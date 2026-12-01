// Pointer dragging for the Word Count badge, with click/drag disambiguation.

import {
    getBadgePositionRange, clampBadgePosition, captureBadgePosition, resolveBadgePosition,
} from './badgePosition.js';

const DRAG_THRESHOLD = 4;

export function makeDraggableBadge(element, { readPosition, writePosition, onClick }) {
    if (!element || element.dataset.wcDraggable === 'true') return;
    element.dataset.wcDraggable = 'true';

    let drag = null;
    let suppressClick = false;
    let suppressTimer = null;
    let layoutFrame = null;
    let preferredPosition = readPosition?.();

    const getRange = () => getBadgePositionRange(
        element.offsetWidth, element.offsetHeight, window.innerWidth, window.innerHeight,
    );
    const setPosition = (x, y) => {
        const position = clampBadgePosition({ x, y }, getRange());
        element.style.left = `${position.x}px`;
        element.style.top = `${position.y}px`;
        element.style.right = 'auto';
        element.style.bottom = 'auto';
        return position;
    };
    const rememberPosition = position => {
        preferredPosition = captureBadgePosition(position, getRange(), preferredPosition);
        writePosition?.(preferredPosition);
    };
    const applySavedPosition = () => {
        // Hidden badges have no measurable size. Wait until they are shown.
        if (drag || !element.offsetWidth || !element.offsetHeight) return;
        let position = resolveBadgePosition(preferredPosition, getRange());
        if (!position && Number.isFinite(preferredPosition?.x) && Number.isFinite(preferredPosition?.y)) {
            position = setPosition(preferredPosition.x, preferredPosition.y);
            rememberPosition(position);
        } else if (position) {
            setPosition(position.x, position.y);
        }
    };
    const queuePositionCheck = () => {
        if (layoutFrame !== null) return;
        layoutFrame = requestAnimationFrame(() => {
            layoutFrame = null;
            applySavedPosition();
        });
    };

    const onPointerDown = event => {
        if (drag) return;
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        const rect = element.getBoundingClientRect();
        drag = {
            pointerId: event.pointerId,
            pointerX: event.clientX,
            pointerY: event.clientY,
            offsetX: event.clientX - rect.left,
            offsetY: event.clientY - rect.top,
            moved: false,
        };
        element.setPointerCapture?.(event.pointerId);
    };

    const onPointerMove = event => {
        if (!drag || event.pointerId !== drag.pointerId) return;
        if (!drag.moved) {
            const distance = Math.hypot(event.clientX - drag.pointerX, event.clientY - drag.pointerY);
            if (distance < DRAG_THRESHOLD) return;
            drag.moved = true;
            element.classList.add('wc-dragging');
        }
        event.preventDefault();
        setPosition(event.clientX - drag.offsetX, event.clientY - drag.offsetY);
    };

    const endDrag = event => {
        if (!drag || event.pointerId !== drag.pointerId) return;
        if (element.hasPointerCapture?.(drag.pointerId)) element.releasePointerCapture(drag.pointerId);
        if (drag.moved) {
            const rect = element.getBoundingClientRect();
            const position = setPosition(rect.left, rect.top);
            rememberPosition(position);
            suppressClick = true;
            clearTimeout(suppressTimer);
            suppressTimer = setTimeout(() => { suppressClick = false; }, 250);
        }
        drag = null;
        element.classList.remove('wc-dragging');
        queuePositionCheck();
    };

    const onClickEvent = event => {
        if (suppressClick) {
            suppressClick = false;
            clearTimeout(suppressTimer);
            event.preventDefault();
            event.stopImmediatePropagation();
            return;
        }
        onClick?.();
    };

    element.addEventListener('pointerdown', onPointerDown);
    element.addEventListener('pointermove', onPointerMove);
    element.addEventListener('pointerup', endDrag);
    element.addEventListener('pointercancel', endDrag);
    element.addEventListener('click', onClickEvent);
    window.addEventListener('resize', queuePositionCheck);

    const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(queuePositionCheck) : null;
    resizeObserver?.observe(element);
    queuePositionCheck();

    return () => {
        element.removeEventListener('pointerdown', onPointerDown);
        element.removeEventListener('pointermove', onPointerMove);
        element.removeEventListener('pointerup', endDrag);
        element.removeEventListener('pointercancel', endDrag);
        element.removeEventListener('click', onClickEvent);
        window.removeEventListener('resize', queuePositionCheck);
        resizeObserver?.disconnect();
        if (layoutFrame !== null) cancelAnimationFrame(layoutFrame);
        clearTimeout(suppressTimer);
        if (drag && element.hasPointerCapture?.(drag.pointerId)) element.releasePointerCapture(drag.pointerId);
        element.classList.remove('wc-dragging');
        delete element.dataset.wcDraggable;
    };
}
