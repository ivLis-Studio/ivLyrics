// A mouse wheel sends one large step per notch, a trackpad many small ones.
const STEP_PX = 40;
const GESTURE_GAP_MS = 120;

/**
 * Turns wheel events into volume steps (1 up, -1 down, 0 none).
 * The first event of a gesture is a step however small it is, then every 40 px of it are one.
 */
export function createVolumeWheelSteps() {
    let direction = 0;
    let distance = 0;
    let at = -Infinity;
    return ({ deltaY, deltaMode, timeStamp }) => {
        if (!deltaY) return 0;
        const continues = timeStamp - at < GESTURE_GAP_MS && Math.sign(deltaY) === direction;
        at = timeStamp;
        direction = Math.sign(deltaY);
        // Some mice report lines or pages instead of pixels.
        distance = continues ? distance + Math.abs(deltaY) * (deltaMode ? STEP_PX : 1) : STEP_PX;
        if (distance < STEP_PX) return 0;
        distance = 0;
        return -direction;
    };
}
