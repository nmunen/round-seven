#include <pebble.h>

static Window *window;
static BatteryChargeState battery;
static char steps[12] = "--";

enum { SETTINGS_KEY = 170, MAX_TITLE = 10, LOGO_W = 80, LOGO_H = 18,
       LOGO_BYTES = LOGO_W * LOGO_H / 8, LEGACY_SIZE = 16 };
typedef struct {
  char title[MAX_TITLE+1];
  uint8_t base, accent, show_steps, rim, reserved;
  uint8_t mode, tint, logo[LOGO_BYTES];
} Settings;
static Settings settings = { .title="Pebble", .show_steps=1, .rim=1 };
static GColor background, ink, accent, badge_ink, track;

// Keep indices in sync with the mobile palette. Light surfaces use deeper tones.
// Keep v1.7 IDs. Legacy 1-3 are dark backgrounds and 5 is light.
enum { BASE_BLACK = 0, BASE_WHITE = 4, LAST_LEGACY_BASE = 5 };
static const uint32_t colors[][2] = {
  {0x55ff00,0x00aa00}, {0x00ffff,0x005555}, {0x00aaff,0x0055aa},
  [4] = {0xff0000,0xaa0000}, {0xff00aa,0xaa0055},
  {0xaa55ff,0x5500aa}, {0xffffff,0x000000}
};

static bool normalize_settings(Settings *s) {
  if (s->mode > 2 || s->tint > 3) return false;
  if (s->accent == 3) s->accent = 0; // Orange is reserved for low battery.
  if (s->rim == 2 || s->rim == 3) s->rim = 1; // Old ticks and arcs become a solid ring.
  if (s->base > LAST_LEGACY_BASE || s->accent >= ARRAY_LENGTH(colors) ||
      s->show_steps > 1 || s->rim > 1 || s->title[MAX_TITLE]) return false;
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
    int dx = (k==1 || k==2) ? 30 : 0;
    // Centre the two strokes of 1 within the same 40 px cell as every digit.
    if (n==1) dx=15;
    int dy = k==0 ? 0 : k==3 ? 66 : k==6 ? 33 : (k==1 || k==5) ? 0 : 33;
    for (int i=0; i<10; i++) {
      int cut = abs(2*i-9)/2;
      if (horizontal) box(ctx,ink,x+7+cut,92+dy+i,26-2*cut,1,0);
      else box(ctx,ink,x+dx+i,92+dy+7+cut,1,29-2*cut,0);
    }
  }
}

static void draw_time(GContext *ctx, int hour, int minute, bool full) {
  const int digits[] = {hour/10, hour%10, minute/10, minute%10};
  // Mirror fixed cells about x=130. A hidden leading zero still reserves its slot.
  static const int positions[] = {29,76,144,191};
  const int first = (!full && hour<10) ? 1 : 0;
  for (int i=first; i<4; ++i) digit(ctx,positions[i],digits[i]);
  graphics_context_set_fill_color(ctx,accent);
  graphics_fill_circle(ctx,GPoint(130,116),6);
  graphics_fill_circle(ctx,GPoint(130,144),6);
}

static void draw_rim(GContext *ctx) {
  if (!settings.rim) return;
  graphics_context_set_fill_color(ctx,accent);
  GRect bounds=GRect(2,2,256,256);
  graphics_fill_radial(ctx,bounds,GOvalScaleModeFitCircle,7,0,TRIG_MAX_ANGLE);
}

// Pitch 10 gives 13 x 23 digits.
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

static void battery_bar(GContext *ctx, GColor color) {
  // Centre the bar in the gap below the time, clear of the outer rim.
  const int y = settings.show_steps ? 183 : 196;
  const int percent = battery.charge_percent;
  // Ten blocks, retaining partial fill for non-decile battery readings.
  for (int i=0; i<10; ++i) {
    int x = 51 + 16*i;
    int remaining = percent - 10*i;
    box(ctx,track,x,y,14,6,1);
    if (remaining > 0) {
      int filled = remaining >= 10 ? 14 : (14*remaining+5)/10;
      box(ctx,color,x,y,filled,6,filled < 3 ? 0 : 1);
    }
  }
}

static void draw_logo(GContext *ctx) {
  GColor colors[] = {ink, accent, GColorWhite, GColorBlack};
  graphics_context_set_stroke_color(ctx,colors[settings.tint]);
  for (int i=0; i<LOGO_BYTES; ++i) {
    uint8_t bits=settings.logo[i];
    for (int b=0; bits; ++b, bits>>=1) {
      if (bits & 1) graphics_draw_pixel(ctx,GPoint(90+(8*i)%LOGO_W+b,18+(8*i)/LOGO_W));
    }
  }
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
  draw_rim(ctx);
  if (settings.mode==1) draw_logo(ctx);
  else if (settings.mode==0 && settings.title[0]) {
    GSize size = graphics_text_layout_get_content_size(settings.title,
      fonts_get_system_font(FONT_KEY_GOTHIC_18_BOLD),GRect(0,0,260,38),
      GTextOverflowModeTrailingEllipsis,GTextAlignmentCenter);
    label(ctx,settings.title,0,settings.rim ? 14 : 10,260,ink,
          size.w > 88 ? FONT_KEY_GOTHIC_14_BOLD : FONT_KEY_GOTHIC_18_BOLD);
  }
  static const char days[][4] = {"SUN","MON","TUE","WED","THU","FRI","SAT"};
  box(ctx,accent,66,46,55,27,7);
  label(ctx,days[t->tm_wday],66,43,55,badge_ink,FONT_KEY_GOTHIC_24_BOLD);
  small_number(ctx,131,48,date);
  draw_time(ctx,hour,t->tm_min,full);

  if (settings.show_steps) {
    int width = 16*(int)strlen(steps)-3;
    int start = (260-width-28)/2;
    footprints(ctx,start,205,accent);
    small_number(ctx,start+28,205,steps);
  }
  battery_bar(ctx,charge);
}

static void refresh(struct tm *t, TimeUnits changed) {
  update_steps();
  layer_mark_dirty(window_get_root_layer(window));
}

static void battery_changed(BatteryChargeState state) {
  battery = state;
  layer_mark_dirty(window_get_root_layer(window));
}

// A single message carries the display mode, tint and optional 1-bit image.
static bool read_logo(Settings *s, Tuple *tuple) {
  if (!tuple) return true;
  if (tuple->type!=TUPLE_CSTRING ||
      (tuple->length!=3 && tuple->length!=3+2*LOGO_BYTES)) return false;
  const char *p=tuple->value->cstring;
  s->mode=p[0]-'0';
  s->tint=p[1]-'0';
  if (tuple->length==3) return s->mode!=1;
  bool any=false;
  for (int i=0; i<2*LOGO_BYTES; ++i) {
    char c=p[2+i];
    if (c>='0' && c<='9') c-='0';
    else if (c>='a' && c<='f') c=c-'a'+10;
    else return false;
    s->logo[i/2]=(s->logo[i/2]<<4)|c;
    if (c) any=true;
  }
  return any;
}

static void receive(DictionaryIterator *iter, void *context) {
  Tuple *title = dict_find(iter,MESSAGE_KEY_Title);
  Tuple *base = dict_find(iter,MESSAGE_KEY_Base);
  Tuple *color = dict_find(iter,MESSAGE_KEY_Accent);
  Tuple *show = dict_find(iter,MESSAGE_KEY_ShowSteps);
  Tuple *rim = dict_find(iter,MESSAGE_KEY_Rim);
  if (!title || title->type != TUPLE_CSTRING || !title->length ||
      title->length > sizeof(settings.title) || !base || !color || !show) return;
  Settings next = {0};
  if (!read_logo(&next,dict_find(iter,MESSAGE_KEY_Logo))) return;
  memcpy(next.title,title->value->cstring,title->length);
  next.base = base->value->uint8;
  next.accent = color->value->uint8;
  next.show_steps = show->value->uint8;
  next.rim = rim ? rim->value->uint8 : settings.rim;
  if (!normalize_settings(&next) || !memcmp(&settings,&next,sizeof(next))) return;
  if (persist_write_data(SETTINGS_KEY,&next,sizeof(next)) != (int)sizeof(next)) return;
  settings = next;
  apply_colors();
  update_steps();
  layer_mark_dirty(window_get_root_layer(window));
}

int main(void) {
  Settings stored = {.rim = 1};
  int bytes = persist_read_data(SETTINGS_KEY,&stored,sizeof(stored));
  // v1.10 had no rim. Preserve explicit choices from later versions.
  if (((bytes >= LEGACY_SIZE-2 && bytes <= LEGACY_SIZE) || bytes == (int)sizeof(stored))
      && normalize_settings(&stored)) settings = stored;
  window = window_create();
  apply_colors();
  app_message_register_inbox_received(receive);
  app_message_open(512,64);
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
