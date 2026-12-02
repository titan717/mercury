//! Mercury ASCII engine.
//!
//! Rasterizes three tilted orbit rings around a small core (the Mercury knot, as
//! geometry) into a character grid, donut.c style: sample each surface, project,
//! keep the nearest sample per cell, shade by Lambert + a rim term.
//!
//! The host (JS) owns nothing but two views into linear memory:
//!   glyph[cols*rows]  index into the ramp, 0 = empty
//!   light[cols*rows]  0..255 brightness for phosphor intensity
//! No allocator, no std formatting: the whole module is a few KB.

#![no_std]

use core::panic::PanicInfo;

#[panic_handler]
fn panic(_: &PanicInfo) -> ! {
    loop {}
}

const MAX_COLS: usize = 240;
const MAX_ROWS: usize = 120;
const CELLS: usize = MAX_COLS * MAX_ROWS;

static mut GLYPH: [u8; CELLS] = [0; CELLS];
static mut LIGHT: [u8; CELLS] = [0; CELLS];
static mut ZBUF: [f32; CELLS] = [0.0; CELLS];
static mut COLS: usize = 96;
static mut ROWS: usize = 48;
static mut CX_SHIFT: f32 = 0.0;

/// Horizontal offset of the knot centre as a fraction of the grid width.
#[no_mangle]
pub extern "C" fn set_shift(f: f32) {
    unsafe { CX_SHIFT = f; }
}

/// Ramp length is shared with the host: " .,-~:;=!*#$@" (13 entries, 0 = blank).
const RAMP_LEN: f32 = 12.0;

#[inline(always)]
fn fract(x: f32) -> f32 {
    x - floor(x)
}
#[inline(always)]
fn floor(x: f32) -> f32 {
    let i = x as i32 as f32;
    if i > x { i - 1.0 } else { i }
}

// Polynomial sin/cos (Bhaskara-free, 5th order) keep the binary tiny and are
// accurate to ~1e-4, which is invisible at ASCII resolution.
#[inline(always)]
fn sin(x: f32) -> f32 {
    const TAU: f32 = core::f32::consts::TAU;
    const PI: f32 = core::f32::consts::PI;
    let mut t = x - TAU * floor(x / TAU + 0.5); // -pi..pi
    let mut sign = 1.0;
    if t > PI * 0.5 {
        t = PI - t;
    } else if t < -PI * 0.5 {
        t = -PI - t;
    }
    if t < 0.0 {
        sign = -1.0;
        t = -t;
    }
    let t2 = t * t;
    sign * t * (1.0 - t2 / 6.0 * (1.0 - t2 / 20.0 * (1.0 - t2 / 42.0)))
}
#[inline(always)]
fn cos(x: f32) -> f32 {
    sin(x + core::f32::consts::FRAC_PI_2)
}
#[inline(always)]
fn sqrt(x: f32) -> f32 {
    if x <= 0.0 {
        return 0.0;
    }
    let mut y = f32::from_bits((x.to_bits() >> 1) + 0x1fbd_1df5);
    y = 0.5 * (y + x / y);
    0.5 * (y + x / y)
}

#[derive(Clone, Copy)]
struct V3 {
    x: f32,
    y: f32,
    z: f32,
}
impl V3 {
    const fn new(x: f32, y: f32, z: f32) -> Self {
        V3 { x, y, z }
    }
}

#[derive(Clone, Copy)]
struct Rot {
    m: [f32; 9],
}
impl Rot {
    fn euler(ax: f32, ay: f32, az: f32) -> Self {
        let (sx, cx) = (sin(ax), cos(ax));
        let (sy, cy) = (sin(ay), cos(ay));
        let (sz, cz) = (sin(az), cos(az));
        // R = Rz * Ry * Rx
        Rot {
            m: [
                cz * cy,
                cz * sy * sx - sz * cx,
                cz * sy * cx + sz * sx,
                sz * cy,
                sz * sy * sx + cz * cx,
                sz * sy * cx - cz * sx,
                -sy,
                cy * sx,
                cy * cx,
            ],
        }
    }
    #[inline(always)]
    fn ap(&self, v: V3) -> V3 {
        let m = &self.m;
        V3::new(
            m[0] * v.x + m[1] * v.y + m[2] * v.z,
            m[3] * v.x + m[4] * v.y + m[5] * v.z,
            m[6] * v.x + m[7] * v.y + m[8] * v.z,
        )
    }
    fn mul(&self, o: &Rot) -> Rot {
        let a = &self.m;
        let b = &o.m;
        let mut r = [0.0f32; 9];
        let mut i = 0;
        while i < 3 {
            let mut j = 0;
            while j < 3 {
                r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
                j += 1;
            }
            i += 1;
        }
        Rot { m: r }
    }
}

#[no_mangle]
pub extern "C" fn glyph_ptr() -> *const u8 {
    core::ptr::addr_of!(GLYPH) as *const u8
}
#[no_mangle]
pub extern "C" fn light_ptr() -> *const u8 {
    core::ptr::addr_of!(LIGHT) as *const u8
}

/// Set the grid size; clamps to the static buffers. Returns cols*rows.
#[no_mangle]
pub extern "C" fn resize(cols: u32, rows: u32) -> u32 {
    unsafe {
        COLS = (cols as usize).clamp(8, MAX_COLS);
        ROWS = (rows as usize).clamp(4, MAX_ROWS);
        (COLS * ROWS) as u32
    }
}

/// Render one frame.
/// t: seconds. rx/ry: user rotation (radians). spread: 0..1 ring separation
/// (scroll driven, 0 = collapsed into one ring, 1 = full knot). aspect: cell
/// height / width (≈2 for monospace).
#[no_mangle]
pub extern "C" fn render(t: f32, rx: f32, ry: f32, spread: f32, aspect: f32) -> u32 {
    unsafe { render_inner(t, rx, ry, spread, aspect) }
}

unsafe fn plot(cols: usize, rows: usize, p: V3, n: V3, light: V3, cx: f32, cy: f32, scale: f32, aspect: f32, boost: f32) -> u32 {
    // camera at z = -dist looking +z
    let dist = 4.2;
    let z = p.z + dist;
    if z <= 0.1 {
        return 0;
    }
    let ooz = 1.0 / z;
    let sx = cx + p.x * scale * ooz;
    let sy = cy - p.y * scale * ooz / aspect;
    if sx < 0.0 || sy < 0.0 {
        return 0;
    }
    let ix = sx as usize;
    let iy = sy as usize;
    if ix >= cols || iy >= rows {
        return 0;
    }
    let idx = iy * cols + ix;
    let zb = core::ptr::addr_of_mut!(ZBUF) as *mut f32;
    if ooz <= *zb.add(idx) {
        return 0;
    }
    *zb.add(idx) = ooz;
    // Lambert + view rim; view dir is -z.
    let lam = n.x * light.x + n.y * light.y + n.z * light.z;
    let rim = 1.0 - (-n.z).abs().min(1.0);
    let mut l = 0.12 + 0.78 * lam.max(0.0) + 0.35 * rim * rim;
    l *= boost;
    let l = l.clamp(0.0, 1.0);
    let g = core::ptr::addr_of_mut!(GLYPH) as *mut u8;
    let li = core::ptr::addr_of_mut!(LIGHT) as *mut u8;
    *g.add(idx) = 1 + (l * (RAMP_LEN - 1.0) + 0.5) as u8;
    *li.add(idx) = (l * 255.0) as u8;
    1
}

trait Abs {
    fn abs(self) -> Self;
}
impl Abs for f32 {
    #[inline(always)]
    fn abs(self) -> f32 {
        if self < 0.0 { -self } else { self }
    }
}

unsafe fn render_inner(t: f32, rx: f32, ry: f32, spread: f32, aspect: f32) -> u32 {
    let cols = COLS;
    let rows = ROWS;
    let n = cols * rows;
    let g = core::ptr::addr_of_mut!(GLYPH) as *mut u8;
    let li = core::ptr::addr_of_mut!(LIGHT) as *mut u8;
    let zb = core::ptr::addr_of_mut!(ZBUF) as *mut f32;
    let mut i = 0;
    while i < n {
        *g.add(i) = 0;
        *li.add(i) = 0;
        *zb.add(i) = 0.0;
        i += 1;
    }

    let cx = cols as f32 * 0.5 + CX_SHIFT * cols as f32;
    let cy = rows as f32 * 0.5;
    // Fit the knot to the smaller axis (rows are taller than columns are wide).
    let fit_w = cols as f32 * 0.5;
    let fit_h = rows as f32 * 0.5 * aspect;
    let scale = (if fit_w < fit_h { fit_w } else { fit_h }) * 2.05;

    let light = {
        let l = V3::new(-0.45, 0.62, -0.64);
        let m = sqrt(l.x * l.x + l.y * l.y + l.z * l.z);
        V3::new(l.x / m, l.y / m, l.z / m)
    };

    let world = Rot::euler(rx + sin(t * 0.21) * 0.18, ry + t * 0.32, sin(t * 0.13) * 0.1);
    let mut lit = 0u32;

    // Sample density scales with grid size so big screens stay solid.
    let k = (cols as f32 / 96.0).max(0.6);
    let n_major = (420.0 * k) as u32;
    let n_minor = (26.0 * k.min(1.6)) as u32;

    // Three ribbons, 60° apart around the view axis, each tilted out of plane.
    let mut ring = 0;
    while ring < 3 {
        let fr = ring as f32;
        let az = fr * core::f32::consts::FRAC_PI_3 * spread + t * 0.05;
        let tilt = 1.12 + 0.08 * sin(t * 0.7 + fr * 2.1);
        let local = Rot::euler(tilt * spread + (1.0 - spread) * 1.3, 0.0, az);
        let m = world.mul(&local);
        let major = 1.0;
        let minor_w = 0.15; // ribbon width (in-plane)
        let minor_h = 0.055; // ribbon thickness
        // pulse travelling round each ring: the "message in transit"
        let pulse_at = fract(t * 0.16 + fr / 3.0) * core::f32::consts::TAU;
        let mut a = 0;
        while a < n_major {
            let th = a as f32 / n_major as f32 * core::f32::consts::TAU;
            let (st, ct) = (sin(th), cos(th));
            let mut d = th - pulse_at;
            if d < 0.0 {
                d = -d;
            }
            if d > core::f32::consts::PI {
                d = core::f32::consts::TAU - d;
            }
            let boost = 1.0 + 0.9 * (1.0 - (d * 3.2).min(1.0));
            let mut b = 0;
            while b < n_minor {
                let ph = b as f32 / n_minor as f32 * core::f32::consts::TAU;
                let (sp, cp) = (sin(ph), cos(ph));
                // flattened elliptic tube: wide ribbon, thin edge
                let rr = major + minor_w * cp;
                let p = V3::new(rr * ct, rr * st, minor_h * sp);
                let nn = {
                    let nx = cp * ct / minor_w;
                    let ny = cp * st / minor_w;
                    let nz = sp / minor_h;
                    let l = sqrt(nx * nx + ny * ny + nz * nz);
                    V3::new(nx / l, ny / l, nz / l)
                };
                lit += plot(cols, rows, m.ap(p), m.ap(nn), light, cx, cy, scale, aspect, boost);
                b += 1;
            }
            a += 1;
        }
        ring += 1;
    }

    // Core: a small sphere, the planet.
    let rcore = 0.26 + 0.015 * sin(t * 1.7);
    let n_lat = (40.0 * k) as u32;
    let n_lon = (80.0 * k) as u32;
    let mut a = 0;
    while a < n_lat {
        let th = (a as f32 + 0.5) / n_lat as f32 * core::f32::consts::PI;
        let (st, ct) = (sin(th), cos(th));
        let mut b = 0;
        while b < n_lon {
            let ph = b as f32 / n_lon as f32 * core::f32::consts::TAU;
            let nn = V3::new(st * cos(ph), ct, st * sin(ph));
            let wn = world.ap(nn);
            let p = V3::new(wn.x * rcore, wn.y * rcore, wn.z * rcore);
            lit += plot(cols, rows, p, wn, light, cx, cy, scale, aspect, 1.05);
            b += 1;
        }
        a += 1;
    }
    lit
}
