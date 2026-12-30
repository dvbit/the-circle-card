// Draws a stack of layers per input line with the code of the component. See compare.mjs.
#include "renderer.h"
#include <cstdio>
using namespace esphome;
using namespace esphome::the_circle;

static Color buffer[300];

int main() {
  // now leds layers, then for each layer: index type p0..p3 intensity bound value min max thresholds
  unsigned now;
  int leds, count;
  while (scanf("%u %d %d", &now, &leds, &count) == 3) {
    Profile profile;
    for (int k = 0; k < count; k++) {
      int index, type, intensity, bound, on;
      float p[4], value, min, max;
      if (scanf("%d %d %f %f %f %f %d %d %f %f %f %d", &index, &type, p, p + 1, p + 2, p + 3,
                &intensity, &bound, &value, &min, &max, &on) != 12) return 1;
      Primitive *q = create_primitive((PrimitiveType) type);
      for (int i = 0; i < 4; i++) q->params[i] = p[i];
      q->intensity = intensity;
      q->value_map_min = min;
      q->value_map_max = max;
      q->threshold.enabled = on;
      q->colors[0] = Color(200, 100, 50);
      q->colors[1] = Color(10, 220, 90);
      q->colors[2] = Color(0, 0, 255);
      q->colors[3] = Color(90, 9, 99);
      q->ha_bound = bound;
      // -1 stands for an entity that is not available
      const bool valid = value != -1;
      if (bound && type == PRIM_COUNTDOWN && valid) {
        q->on_state("off", 0, true, now - 150001);
        q->on_state("on", 1, true, now - 150000);
      } else if (bound && type == PRIM_SERIES && valid) {
        std::string list = "[10, 40,,70,x,5";
        for (int i = 0; i < 60; i++) list += ",50";
        q->on_state(list + "]", 0, true, now);
      } else if (bound) {
        q->on_state(valid ? std::to_string(value) : "unavailable", value, valid, now);
      }
      profile.set_layer(0, index, q);
    }
    light::AddressableLight light{std::vector<Color>(leds)};
    render_strip(profile, 0, &light, now, buffer, leds);
    for (auto &c : light.leds) printf("%d,%d,%d ", c.r, c.g, c.b);
    puts("");
  }
}
