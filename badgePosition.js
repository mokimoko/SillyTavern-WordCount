// Keep edge spacing or relative placement as the viewport and badge resize.
const EDGE_GAP = 8;
const EDGE_DISTANCE = 48;
const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

export function getBadgePositionRange(width, height, viewportWidth, viewportHeight) {
    return {
        minX: EDGE_GAP,
        minY: EDGE_GAP,
        maxX: Math.max(EDGE_GAP, viewportWidth - width - EDGE_GAP),
        maxY: Math.max(EDGE_GAP, viewportHeight - height - EDGE_GAP),
    };
}

export function clampBadgePosition(position, range) {
    return {
        x: clamp(Number(position.x) || 0, range.minX, range.maxX),
        y: clamp(Number(position.y) || 0, range.minY, range.maxY),
    };
}

function validAxis(axis) {
    return axis && Number.isFinite(axis.value) && axis.value >= 0
        && (axis.mode === 'start' || axis.mode === 'end' || (axis.mode === 'ratio' && axis.value <= 1));
}

function captureAxis(value, min, max, previous) {
    // A cramped viewport must not erase the placement on an axis with no room.
    if (max <= min) return validAxis(previous) ? { ...previous } : { mode: 'end', value: 0 };
    const startGap = value - min;
    const endGap = max - value;
    if (Math.min(startGap, endGap) <= EDGE_DISTANCE) {
        return startGap < endGap
            ? { mode: 'start', value: startGap }
            : { mode: 'end', value: endGap };
    }
    return { mode: 'ratio', value: startGap / (max - min) };
}

export function captureBadgePosition(position, range, previous = null) {
    const clamped = clampBadgePosition(position, range);
    return {
        version: 2,
        ...clamped,
        xAxis: captureAxis(clamped.x, range.minX, range.maxX, previous?.xAxis),
        yAxis: captureAxis(clamped.y, range.minY, range.maxY, previous?.yAxis),
    };
}

function resolveAxis(axis, min, max) {
    const value = axis.mode === 'start' ? min + axis.value
        : axis.mode === 'end' ? max - axis.value
            : min + (max - min) * axis.value;
    return clamp(value, min, max);
}

export function resolveBadgePosition(saved, range) {
    if (saved?.version !== 2 || !validAxis(saved.xAxis) || !validAxis(saved.yAxis)) return null;
    return {
        x: resolveAxis(saved.xAxis, range.minX, range.maxX),
        y: resolveAxis(saved.yAxis, range.minY, range.maxY),
    };
}
