"""FastEnv: CarRacing-v3 with the same physics and the same road pixels, drawn much faster.

Three things make it fast, none of them changes what the agent sees on the rows it reads:
  1. frames where we do not need the image (the repeated frames of frame skip) are not drawn;
  2. polygons that are off screen are filtered with numpy before the (slow) per-polygon Python loop;
  3. the dashboard at the bottom of the image (score text, bars) is not drawn - our state never reads it.
"""
import numpy as np, pygame, gymnasium as gym
from gymnasium.envs.box2d import car_racing as cr

class FastEnv:
    def __init__(self):
        self.env = gym.make("CarRacing-v3", continuous=False)
        self.u = self.env.unwrapped
        self.draw = True
        self.u._render = self._render            # replace the env's drawing function

    # ---- drawing ----
    def _cache_polys(self):
        g = cr.GRASS_DIM
        grass = [[(g*x+g, g*y), (g*x, g*y), (g*x, g*y+g), (g*x+g, g*y+g)]
                 for x in range(-20, 20, 2) for y in range(-20, 20, 2)]
        road = [[(p[0], p[1]) for p in poly] for poly, _ in self.u.road_poly]
        self.polys = grass + road
        self.n_grass = len(grass)
        self.P = np.array(self.polys, dtype=np.float64)          # (n, 4, 2)

    def _render(self, mode):
        u = self.u
        if "t" not in u.__dict__:
            return None
        if mode != "state_pixels" or not self.draw:
            return getattr(u, "state", None) if getattr(u, "state", None) is not None else np.zeros((96, 96, 3), np.uint8)  # skipped frame
        u.surf = pygame.Surface((cr.WINDOW_W, cr.WINDOW_H))
        angle = -u.car.hull.angle
        zoom = 0.1 * cr.SCALE * max(1 - u.t, 0) + cr.ZOOM * cr.SCALE * min(u.t, 1)
        sx, sy = -u.car.hull.position[0] * zoom, -u.car.hull.position[1] * zoom
        tr = pygame.math.Vector2((sx, sy)).rotate_rad(angle)
        trans = (cr.WINDOW_W / 2 + tr[0], cr.WINDOW_H / 4 + tr[1])
        b = cr.PLAYFIELD
        u._draw_colored_polygon(u.surf, [(b, b), (b, -b), (-b, -b), (-b, b)], u.bg_color, zoom, trans, angle, clip=False)
        # numpy pre-filter: which polygons can be on screen (2 px safety margin)?
        c, s = np.cos(angle), np.sin(angle)
        X = (self.P[:, :, 0] * c - self.P[:, :, 1] * s) * zoom + trans[0]
        Y = (self.P[:, :, 0] * s + self.P[:, :, 1] * c) * zoom + trans[1]
        m = cr.MAX_SHAPE_DIM + 2
        vis = ((X >= -m) & (X <= cr.WINDOW_W + m) & (Y >= -m) & (Y <= cr.WINDOW_H + m)).any(axis=1)
        for i in np.nonzero(vis)[0]:                              # same order and same call as the original
            color = u.grass_color if i < self.n_grass else [int(v) for v in u.road_poly[i - self.n_grass][1]]
            u._draw_colored_polygon(u.surf, self.polys[i], color, zoom, trans, angle)
        u.car.draw(u.surf, zoom, trans, angle, False)
        u.surf = pygame.transform.flip(u.surf, False, True)
        return u._create_image_array(u.surf, (cr.STATE_W, cr.STATE_H))

    # ---- episode API ----
    def reset(self, seed=None):
        self.draw = False
        self.env.reset(seed=seed)
        self._cache_polys()
        for i in range(50):                                       # skip the zoom-in animation
            self.draw = (i == 49)
            obs, *_ = self.env.step(0)
        return obs

    def step(self, a, k):
        """Repeat action a for k frames. Returns (image, summed reward, done)."""
        total, done = 0.0, False
        for i in range(k):
            self.draw = (i == k - 1)
            obs, r, term, trunc, _ = self.env.step(a)
            total += r
            if term or trunc:
                done = True
                if not self.draw:
                    self.draw = True
                    obs = self._render("state_pixels")
                break
        return obs, total, done

    def speed(self):
        return float(np.linalg.norm(self.u.car.hull.linearVelocity))

    def close(self):
        self.env.close()
