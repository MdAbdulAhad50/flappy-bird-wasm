#include <math.h>
#include <stdlib.h>

#define PIPE_COUNT 3
#define WORLD_W 480.0f
#define WORLD_H 640.0f
#define GROUND_H 88.0f
#define BIRD_X 118.0f
#define PIPE_W 72.0f
#define GAP_H 168.0f

typedef struct {
    float x;
    float gap_y;
    int passed;
} Pipe;

static float bird_y;
static float bird_v;
static float bird_angle;
static Pipe pipes[PIPE_COUNT];
static float speed;
static int score;
static int state; /* 0 menu, 1 playing, 2 game over */
static unsigned int seed = 2463534242u;

static unsigned int rand_u(void) {
    seed ^= seed << 13;
    seed ^= seed >> 17;
    seed ^= seed << 5;
    return seed;
}
static float rand_range(float lo, float hi) {
    return lo + (float)(rand_u() % 10000u) / 9999.0f * (hi - lo);
}
static float clampf(float x, float lo, float hi) {
    return x < lo ? lo : (x > hi ? hi : x);
}
static void reset_positions(void) {
    bird_y = WORLD_H * 0.46f;
    bird_v = 0.0f;
    bird_angle = 0.0f;
    speed = 190.0f;
    score = 0;
    for (int i = 0; i < PIPE_COUNT; ++i) {
        pipes[i].x = WORLD_W + 110.0f + (float)i * 235.0f;
        pipes[i].gap_y = rand_range(235.0f, 405.0f);
        pipes[i].passed = 0;
    }
}
void game_init(void) {
    reset_positions();
    state = 0;
}
void game_start(void) {
    reset_positions();
    state = 1;
    bird_v = -390.0f;
}
void game_flap(void) {
    if (state == 0) {
        game_start();
    } else if (state == 1) {
        bird_v = -390.0f;
    } else {
        game_start();
    }
}
void game_update(float dt) {
    if (state != 1) return;
    dt = clampf(dt, 0.0f, 0.04f);
    bird_v += 1120.0f * dt;
    bird_y += bird_v * dt;
    bird_angle = clampf(bird_v * 0.075f, -0.45f, 1.05f);

    for (int i = 0; i < PIPE_COUNT; ++i) {
        Pipe *p = &pipes[i];
        p->x -= speed * dt;

        if (!p->passed && p->x + PIPE_W < BIRD_X - 15.0f) {
            p->passed = 1;
            score++;
            speed = 190.0f + (float)score * 4.0f;
            if (speed > 285.0f) speed = 285.0f;
        }
        if (p->x < -PIPE_W - 4.0f) {
            float farthest = pipes[0].x;
            for (int j = 1; j < PIPE_COUNT; ++j)
                if (pipes[j].x > farthest) farthest = pipes[j].x;
            p->x = farthest + 235.0f;
            p->gap_y = rand_range(235.0f, 405.0f);
            p->passed = 0;
        }
    }

    if (bird_y - 15.0f < 0.0f || bird_y + 15.0f > WORLD_H - GROUND_H) {
        state = 2;
        return;
    }

    /* Circle/rectangle collision with pipe bodies. */
    const float r = 13.0f;
    for (int i = 0; i < PIPE_COUNT; ++i) {
        Pipe *p = &pipes[i];
        float left = p->x - r;
        float right = p->x + PIPE_W + r;
        if (BIRD_X + r > left && BIRD_X - r < right) {
            float gap_top = p->gap_y - GAP_H * 0.5f;
            float gap_bottom = p->gap_y + GAP_H * 0.5f;
            if (bird_y - r < gap_top || bird_y + r > gap_bottom) {
                state = 2;
                return;
            }
        }
    }
}
float game_bird_y(void) { return bird_y; }
float game_bird_angle(void) { return bird_angle; }
float game_pipe_x(int i) { return (i >= 0 && i < PIPE_COUNT) ? pipes[i].x : 0.0f; }
float game_pipe_gap_y(int i) { return (i >= 0 && i < PIPE_COUNT) ? pipes[i].gap_y : 0.0f; }
int game_score(void) { return score; }
int game_state(void) { return state; }
int game_pipe_count(void) { return PIPE_COUNT; }
float game_world_width(void) { return WORLD_W; }
float game_world_height(void) { return WORLD_H; }
float game_ground_height(void) { return GROUND_H; }
float game_bird_x(void) { return BIRD_X; }
float game_pipe_width(void) { return PIPE_W; }
float game_gap_height(void) { return GAP_H; }

int main(void) {
    game_init();
    return 0;
}
