#include <pebble.h>

static Window *window;
static BatteryChargeState battery;
static char steps[12] = "--";

enum { SETTINGS_KEY = 170, MAX_TITLE = 10 };
typedef struct {
  char title[MAX_TITLE+1];
  uint8_t base, accent, show_steps;
} Settings;
static Settings settings = { "Pebble", 0, 0, 1 };
static GColor background, ink, accent, badge_ink, track;

// Keep indices in sync with the mobile palette. Light surfaces use deeper tones.
// Keep v1.7 IDs. Legacy 1-3 are dark backgrounds and 5 is light.
enum { BASE_BLACK = 0, BASE_WHITE = 4, LAST_LEGACY_BASE = 5 };
static const uint32_t colors[][2] = {
  {0xaaff00,0x55aa00}, {0x00ffff,0x005555}, {0x55aaff,0x0055aa},
  [4] = {0xff5555,0xaa0000}, {0xff55aa,0xaa0055},
  {0xaaaaff,0x5500aa}, {0xffffff,0x000000}
};

static bool normalize_settings(Settings *s) {
  if (s->accent == 3) s->accent = 0; // Orange is reserved for low battery.
  if (s->base > LAST_LEGACY_BASE || s->accent >= ARRAY_LENGTH(colors) ||
      s->show_steps > 1 || s->title[MAX_TITLE]) return false;
  for (const char *p=s->title; *p; ++p)
    if (*p < 32 || *p > 126) return false;
  return true;
}

static void apply_colors(void) {
  bool light = settings.base >= BASE_WHITE;
  settings.base = light ? BASE_WHITE : BASE_BLACK;
  background = light ? GColorWhite : GColorBlack;
  ink = light ? GColorBlack : GColorWhite;
  accent = GColorFromHEX(colors[settings.accent][light]);
  badge_ink = light && settings.accent != 0 ? GColorWhite : GColorBlack;
  track = light ? GColorLightGray : GColorDarkGray;
  window_set_background_color(window,background);
}

static void update_steps(void) {
  if (!settings.show_steps) return;
  time_t now = time(NULL);
  HealthServiceAccessibilityMask access = health_service_metric_accessible(
    HealthMetricStepCount, time_start_of_today(), now);
  if (access & HealthServiceAccessibilityMaskAvailable) {
    int count = (int)health_service_sum_today(HealthMetricStepCount);
    snprintf(steps,sizeof(steps),"%d",count);
  } else {
    strcpy(steps,"--");
  }
}

static void box(GContext *ctx, GColor color, int x, int y, int w, int h, int radius) {
  graphics_context_set_fill_color(ctx, color);
  graphics_fill_rect(ctx, GRect(x,y,w,h), radius, GCornersAll);
}

// Segments run clockwise from the top, with the centre bar last.
static const uint8_t masks[] = {63,6,91,79,102,109,125,7,127,111};

static void digit(GContext *ctx, int x, int n) {
  for (int k=0; k<7; k++) {
    if (!(masks[n] & (1<<k))) continue;
    bool horizontal = k==0 || k==3 || k==6;
    int dx = (k==1 || k==2) ? 36 : 0;
    int dy = k==0 ? 0 : k==3 ? 74 : k==6 ? 37 : (k==1 || k==5) ? 0 : 37;
    for (int i=0; i<10; i++) {
      int cut = abs(2*i-9)/2;
      if (horizontal) box(ctx,ink,x+7+cut,88+dy+i,32-2*cut,1,0);
      else box(ctx,ink,x+dx+i,88+dy+7+cut,1,33-2*cut,0);
    }
  }
}

// Pitch 10 gives 13 x 23 digits, pitch 8 gives 11 x 19 weekday letters.
static void segments(GContext *ctx, int x, int y, uint8_t mask, GColor color, int pitch) {
  const uint8_t offsets[][2] = {
    {2,0},{pitch,2},{pitch,pitch+2},{2,2*pitch},{0,pitch+2},{0,2},{2,pitch}
  };
  for (int k=0; k<7; k++) {
    if (!(mask & (1<<k))) continue;
    bool h = k==0 || k==3 || k==6;
    box(ctx,color,x+offsets[k][0],y+offsets[k][1],h?pitch-1:3,h?3:pitch-1,1);
  }
}

static void weekday(GContext *ctx, int x, int y, int day) {
  static const char days[][4] = {"SUN","MON","TUE","WED","THU","FRI","SAT"};
  static const uint8_t letters[26] = {
    ['A'-'A']=119, ['D'-'A']=63, ['E'-'A']=121, ['F'-'A']=113,
    ['H'-'A']=118, ['I'-'A']=9, ['M'-'A']=54, ['N'-'A']=54,
    ['O'-'A']=63, ['R'-'A']=115, ['S'-'A']=109, ['T'-'A']=1,
    ['U'-'A']=62, ['W'-'A']=54
  };
  for (int i=0; i<3; i++, x+=15) {
    char c = days[day][i];
    segments(ctx,x,y,letters[c-'A'],badge_ink,8);
    if (c=='D') box(ctx,badge_ink,x,y,3,19,0);
    if (c=='I' || c=='T') {
      box(ctx,badge_ink,x+4,y+4,3,6,1);
      box(ctx,badge_ink,x+4,y+11,3,c=='I'?4:8,1);
    }
    // Additional diagonal strokes distinguish M, N, W and R.
    for (int j=0; j<7; j++) {
      int a = j/3;
      if (c=='M' || c=='N') box(ctx,badge_ink,x+2+a,y+2+j,2,1,0);
      if (c=='M') box(ctx,badge_ink,x+7-a,y+2+j,2,1,0);
      if (c=='W') {
        box(ctx,badge_ink,x+2+a,y+16-j,2,1,0);
        box(ctx,badge_ink,x+7-a,y+16-j,2,1,0);
      }
      if (c=='N') box(ctx,badge_ink,x+5+a,y+10+j,2,1,0);
      if (c=='R') box(ctx,badge_ink,x+4+j*4/6,y+12+j,3,1,0);
    }
  }
}

static void small_number(GContext *ctx, int x, int y, const char *text) {
  for (; *text; text++) {
    if (*text == '/') {
      for (int i=0; i<23; i++)
        box(ctx,ink,x+6-i*7/23,y+i,2,1,0);
      x += 11;
      continue;
    }
    uint8_t mask = (*text >= '0' && *text <= '9') ? masks[*text-'0'] : 64;
    segments(ctx,x,y,mask,ink,10);
    x += 16;
  }
}

static void label(GContext *ctx, const char *text, int x, int y, int width, GColor color, const char *font) {
  graphics_context_set_text_color(ctx,color);
  graphics_draw_text(ctx,text,fonts_get_system_font(font),
    GRect(x,y,width,38),GTextOverflowModeTrailingEllipsis,GTextAlignmentCenter,NULL);
}

static void footprints(GContext *ctx, int x, int y, GColor color) {
  // Stagger the soles and offset the heels towards the centre.
  box(ctx,color,x,y+6,8,11,4);
  box(ctx,color,x+2,y+19,6,5,2);
  box(ctx,color,x+12,y,8,11,4);
  box(ctx,color,x+12,y+13,6,5,2);
}

static GPoint on_arc(int degrees) {
  int32_t angle = DEG_TO_TRIGANGLE(degrees);
  return GPoint(130 + 115*sin_lookup(angle)/TRIG_MAX_RATIO,
                130 - 115*cos_lookup(angle)/TRIG_MAX_RATIO);
}

static void battery_arc(GContext *ctx, GColor color) {
  const int end = 230 - battery.charge_percent;
  const GRect bounds = GRect(12,12,236,236);
  graphics_context_set_fill_color(ctx,track);
  graphics_fill_radial(ctx,bounds,GOvalScaleModeFitCircle,6,
                       DEG_TO_TRIGANGLE(130),DEG_TO_TRIGANGLE(230));
  graphics_fill_circle(ctx,on_arc(130),3);
  graphics_context_set_fill_color(ctx,battery.charge_percent ? color : track);
  graphics_fill_circle(ctx,on_arc(230),3);
  if (battery.charge_percent > 0) {
    graphics_fill_radial(ctx,bounds,GOvalScaleModeFitCircle,6,
                         DEG_TO_TRIGANGLE(end),DEG_TO_TRIGANGLE(230));
  }
  if (battery.charge_percent == 100) graphics_fill_circle(ctx,on_arc(130),3);
}

static void draw(Layer *layer, GContext *ctx) {
  time_t now = time(NULL);
  struct tm *t = localtime(&now);
  int hour = t->tm_hour;
  bool full = clock_is_24h_style();
  if (!full) hour = (hour+11)%12+1;


  GColor charge = battery.charge_percent <= 20 ? GColorOrange : accent;
  char date[8];
  strftime(date,sizeof(date),"%m/%d",t);

  box(ctx,background,0,0,260,260,0);
  box(ctx,accent,66,46,55,27,7);
  if (settings.title[0]) {
    GSize size = graphics_text_layout_get_content_size(settings.title,
      fonts_get_system_font(FONT_KEY_GOTHIC_18_BOLD),GRect(0,0,260,38),
      GTextOverflowModeTrailingEllipsis,GTextAlignmentCenter);
    label(ctx,settings.title,0,10,260,ink,
          size.w > 110 ? FONT_KEY_GOTHIC_14_BOLD : FONT_KEY_GOTHIC_18_BOLD);
  }
  weekday(ctx,73,50,t->tm_wday);
  small_number(ctx,131,48,date);
  if (full || hour >= 10) digit(ctx,16,hour/10);
  digit(ctx,68,hour%10);
  digit(ctx,146,t->tm_min/10);
  digit(ctx,198,t->tm_min%10);
  graphics_context_set_fill_color(ctx,accent);
  graphics_fill_circle(ctx,GPoint(130,114),7);
  graphics_fill_circle(ctx,GPoint(130,146),7);

  if (settings.show_steps) {
    int width = 16*(int)strlen(steps)-3;
    int start = (260-width-28)/2;
    footprints(ctx,start,190,accent);
    small_number(ctx,start+28,190,steps);
  }
  battery_arc(ctx,charge);
}

static void refresh(struct tm *t, TimeUnits changed) {
  update_steps();
  layer_mark_dirty(window_get_root_layer(window));
}

static void battery_changed(BatteryChargeState state) {
  battery = state;
  layer_mark_dirty(window_get_root_layer(window));
}

static void receive(DictionaryIterator *iter, void *context) {
  Tuple *title = dict_find(iter,MESSAGE_KEY_Title);
  Tuple *base = dict_find(iter,MESSAGE_KEY_Base);
  Tuple *color = dict_find(iter,MESSAGE_KEY_Accent);
  Tuple *show = dict_find(iter,MESSAGE_KEY_ShowSteps);
  if (!title || title->type != TUPLE_CSTRING || !title->length ||
      title->length > sizeof(settings.title) || !base || !color || !show) return;
  Settings next = {0};
  memcpy(next.title,title->value->cstring,title->length);
  next.base = base->value->uint8;
  next.accent = color->value->uint8;
  next.show_steps = show->value->uint8;
  if (!normalize_settings(&next) || !memcmp(&settings,&next,sizeof(next))) return;
  settings = next;
  persist_write_data(SETTINGS_KEY,&settings,sizeof(settings));
  apply_colors();
  update_steps();
  layer_mark_dirty(window_get_root_layer(window));
}

int main(void) {
  Settings stored;
  if (persist_read_data(SETTINGS_KEY,&stored,sizeof(stored)) == (int)sizeof(stored)
      && normalize_settings(&stored)) settings = stored;
  window = window_create();
  apply_colors();
  app_message_register_inbox_received(receive);
  app_message_open(256,64);
  layer_set_update_proc(window_get_root_layer(window),draw);
  battery = battery_state_service_peek();
  update_steps();
  window_stack_push(window,false);
  tick_timer_service_subscribe(MINUTE_UNIT,refresh);
  battery_state_service_subscribe(battery_changed);
  app_event_loop();
  battery_state_service_unsubscribe();
  tick_timer_service_unsubscribe();
  window_destroy(window);
}
