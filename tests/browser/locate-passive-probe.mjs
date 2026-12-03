// Pure browser callbacks shared by controlled overlap and actual-browser-zoom tests.
// These functions are serialized by Playwright. Keep them free of imports and closure dependencies.
// They restore native timers before application work and never replace React state.

export function observePendingLocateResize() {
    // Window resize is AT_TARGET. Register before the application listener,
    // so its synchronous setTimeout sees the event while dispatch is active.
    const probeWindow = window;
    const observeResize = (event) => { probeWindow.c112ResizeEvent = event; };
    window.addEventListener('resize', observeResize, true);
    probeWindow.c112DisposeResize = () => {
        window.removeEventListener('resize', observeResize, true);
        delete probeWindow.c112ResizeEvent;
        delete probeWindow.c112DisposeResize;
    };
}
export function installPendingLocateProbe() {
    const root = document.querySelector('[data-testid="portal-root"]');
    const target = root?.querySelector('[data-testid="facility-fee"]');
    const button = document.querySelector('.receipt-lines button[title*="Administrative Facility Fee"]');
    if (!root || !target || !button || !target.dataset.clearviewId || button.dataset.cvSource !== target.dataset.clearviewId) {
        throw new Error('C112 setup: missing or mismatched actual source');
    }
    const sourceId = target.dataset.clearviewId;
    const events = [];
    const record = (name, trusted) => events.push({ name, at: performance.now(), ...(trusted === undefined ? {} : { trusted }) });
    const state = () => ({ text: root.textContent, inputs: [...root.querySelectorAll('input')].map(input => ({
            name: input.name, type: input.type, value: input.value, checked: input.checked,
            attributes: [...input.attributes].map(attribute => [attribute.name, attribute.value]).sort(),
        })), monthly: root.querySelector('[data-testid="portal-monthly"]')?.textContent, badges: root.querySelectorAll('[data-clearview-badge]').length });
    const original = state();
    const originalTargetStyle = target.getAttribute('style');
    const originalTargetText = target.textContent;
    let replacement;
    let replacementHadOriginalId = false;
    const geometry = () => {
        const rect = target.getBoundingClientRect();
        const clip = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
        for (let parent = target.parentElement; parent; parent = parent.parentElement) {
            const style = getComputedStyle(parent), bounds = parent.getBoundingClientRect();
            if (/^(auto|scroll|hidden|clip)$/.test(style.overflowX)) {
                clip.left = Math.max(clip.left, bounds.left + parent.clientLeft);
                clip.right = Math.min(clip.right, bounds.left + parent.clientLeft + parent.clientWidth);
            }
            if (/^(auto|scroll|hidden|clip)$/.test(style.overflowY)) {
                clip.top = Math.max(clip.top, bounds.top + parent.clientTop);
                clip.bottom = Math.min(clip.bottom, bounds.top + parent.clientTop + parent.clientHeight);
            }
        }
        const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        return { rect: rect.toJSON(), clip, scrollY, viewport: { width: innerWidth, height: innerHeight },
            visible: rect.width > 0 && rect.height > 0 && rect.left >= clip.left - 1 && rect.right <= clip.right + 1 && rect.top >= clip.top - 1 && rect.bottom <= clip.bottom + 1,
            centerHit: !!hit && target.contains(hit) };
    };
    const mutations = [];
    const collect = (records) => {
        for (const mutation of records)
            mutations.push({ node: mutation.target === target ? 'original' : 'replacement',
                oldValue: mutation.oldValue, value: mutation.target.getAttribute('style') });
    };
    const observer = new MutationObserver(collect);
    observer.observe(target, { attributes: true, attributeFilter: ['style'], attributeOldValue: true });
    const hasOutline = (node) => {
        const scratch = document.createElement('div');
        return mutations.some(mutation => (!node || mutation.node === node) && [mutation.oldValue, mutation.value].some(value => {
            scratch.style.cssText = value ?? '';
            return scratch.style.getPropertyPriority('outline') === 'important' && scratch.style.outline.includes('3px');
        }));
    };
    const sourceEvents = [];
    const onSourceEvent = (event) => sourceEvents.push(event.type);
    for (const name of ['input', 'change', 'submit'])
        root.addEventListener(name, onSourceEvent);
    const onClick = (event) => record('locate-click-event', event.isTrusted);
    button.addEventListener('click', onClick);
    const nativeSetTimeout = window.setTimeout;
    const nativeClearTimeout = window.clearTimeout;
    let captured = 0, armed = true, scanWalks = 0;
    let held;
    const onResize = (event) => {
        record('resize-event', event.isTrusted);
    };
    window.addEventListener('resize', onResize, true);
    const hookedSetTimeout = ((handler, delay, ...args) => {
        const resizeEvent = window.c112ResizeEvent;
        if (!armed || !resizeEvent || resizeEvent.eventPhase === Event.NONE || delay !== 80 || typeof handler !== 'function')
            return nativeSetTimeout.call(window, handler, delay, ...args);
        armed = false;
        captured++;
        record('passive-timer-captured');
        const id = nativeSetTimeout.call(window, () => { if (held) {
            held.due = true;
            record('passive-timer-due');
        } }, delay);
        held = { id, callback: () => { Reflect.apply(handler, window, args); }, due: false, cancelled: false, executed: false };
        return id;
    });
    const hookedClearTimeout = ((id) => {
        if (held?.id === id && !held.executed) {
            held.cancelled = true;
            record('held-timer-cancelled');
        }
        nativeClearTimeout.call(window, id);
    });
    window.setTimeout = hookedSetTimeout;
    window.clearTimeout = hookedClearTimeout;
    const restoreTimers = () => {
        if (window.setTimeout === hookedSetTimeout)
            window.setTimeout = nativeSetTimeout;
        if (window.clearTimeout === hookedClearTimeout)
            window.clearTimeout = nativeClearTimeout;
        window.removeEventListener('resize', onResize, true);
        window.c112DisposeResize?.();
    };
    let actionOrder;
    let fixtureMutation = 'none';
    let beforeLocate;
    window.c112LocateProbe = {
        ready: () => ({ captured, due: held?.due ?? false, cancelled: held?.cancelled ?? false }),
        outlined: () => { collect(observer.takeRecords()); return hasOutline(); },
        run: (requestedOrder, requestedMutation) => {
            if (captured !== 1 || !held?.due || held.cancelled || held.executed)
                throw new Error('C112 setup: no single due, uncancelled passive callback');
            if (!button.isConnected || button.disabled || root.querySelector('[data-testid="facility-fee"]') !== target)
                throw new Error('C112 setup: source/action identity changed');
            beforeLocate = geometry();
            if (beforeLocate.visible)
                throw new Error('C112 setup: target was already visible');
            actionOrder = requestedOrder;
            fixtureMutation = requestedMutation;
            // Restore native timers before running application code. In particular,
            // its 1500ms outline cleanup and subsequent passive scans stay real.
            restoreTimers();
            const flush = () => {
                const request = held;
                request.executed = true;
                record('scan-callback-start');
                const query = root.querySelectorAll;
                root.querySelectorAll = ((selector) => {
                    if (selector === '*')
                        scanWalks++;
                    return query.call(root, selector);
                });
                try {
                    request.callback();
                }
                finally {
                    root.querySelectorAll = query;
                    record('scan-callback-end');
                }
            };
            const click = () => { record('locate-click-start'); button.click(); record('locate-click-return'); };
            const change = () => {
                if (requestedMutation === 'none')
                    return;
                record('fixture-' + requestedMutation + '-start');
                if (requestedMutation === 'changed-price') {
                    if (target.textContent !== 'Administrative Facility Fee: $149.00')
                        throw new Error('C112 setup: unexpected fee text');
                    target.textContent = 'Administrative Facility Fee: $159.00';
                }
                else if (requestedMutation.startsWith('replacement')) {
                    replacement = target.cloneNode(true);
                    replacementHadOriginalId = replacement.dataset.clearviewId === sourceId;
                    observer.observe(replacement, { attributes: true, attributeFilter: ['style'], attributeOldValue: true });
                    target.replaceWith(replacement);
                    if (requestedMutation.startsWith('replacement-newer-focus')) {
                        const other = document.querySelector('[data-testid="reset-portal"]');
                        if (!other)
                            throw new Error('Missing newer-focus control');
                        other.focus({ preventScroll: true });
                        if (requestedMutation === 'replacement-newer-focus-lost')
                            other.blur();
                    }
                    else if (requestedMutation === 'replacement-newer-scroll') {
                        // Controlled host event, not a physical-wheel claim.
                        const wheel = new WheelEvent('wheel', { deltaY: 100, bubbles: true });
                        document.dispatchEvent(wheel);
                        record('controlled-wheel-event', wheel.isTrusted);
                        window.scrollBy(0, 100);
                    }
                    else if (requestedMutation === 'replacement-departed') {
                        // Lifecycle simulation covers departure-then-return bookkeeping.
                        // It is not evidence of a native tab/window switch.
                        window.dispatchEvent(new Event('blur'));
                        window.dispatchEvent(new Event('focus'));
                    }
                }
                else {
                    const rescan = document.querySelector('button[aria-label="Rescan portal"]');
                    if (!rescan || rescan.disabled)
                        throw new Error('C112 setup: unavailable actual Rescan');
                    const onRescan = (event) => record('explicit-rescan-event', event.isTrusted);
                    rescan.addEventListener('click', onRescan, { once: true });
                    try {
                        rescan.click();
                    }
                    finally {
                        rescan.removeEventListener('click', onRescan);
                    }
                }
                record('fixture-' + requestedMutation + '-end');
            };
            // Deliberately one browser task, without awaiting a render between calls.
            record('controlled-task-start');
            if (requestedOrder === 'scan-before-click') {
                flush();
                click();
            }
            else {
                click();
                change();
                flush();
            }
            record('controlled-task-end');
        },
        dispose: () => {
            collect(observer.takeRecords());
            observer.disconnect();
            restoreTimers();
            if (held && !held.executed)
                nativeClearTimeout.call(window, held.id);
            for (const name of ['input', 'change', 'submit'])
                root.removeEventListener(name, onSourceEvent);
            button.removeEventListener('click', onClick);
            const outlineObserved = hasOutline();
            const current = state();
            return { model: 'Controlled callback scheduling and programmatic click; no React-state replacement or trusted-pointer claim',
                actionOrder, fixtureMutation, events,
                actionSequence: events.filter(event => /^(scan-callback-|locate-click-)/.test(event.name)).map(event => event.name),
                captured, due: held?.due, cancelled: held?.cancelled, executed: held?.executed,
                scanWalks, timerHooksRestored: window.setTimeout === nativeSetTimeout && window.clearTimeout === nativeClearTimeout,
                sourceId, sameSource: root.querySelector('[data-testid="facility-fee"]') === target && target.dataset.clearviewId === sourceId,
                original, current, originalStyle: originalTargetStyle, finalStyle: target.getAttribute('style'),
                controlsUnchanged: JSON.stringify(current.inputs) === JSON.stringify(original.inputs),
                onlyExpectedFeeTextChanged: current.text === original.text?.replace('Administrative Facility Fee: $149.00', 'Administrative Facility Fee: $159.00'),
                originalTargetText, currentTargetText: root.querySelector('[data-testid="facility-fee"]')?.textContent,
                originalOutlined: hasOutline('original'), replacementOutlined: hasOutline('replacement'),
                replacementHadOriginalId, replacementIsCurrent: !!replacement && root.querySelector('[data-testid="facility-fee"]') === replacement,
                replacementCurrentId: replacement?.dataset.clearviewId, replacementStyle: replacement?.getAttribute('style'),
                sourceEvents, mutations, outlineObserved, beforeLocate, geometry: geometry(),
                sourceSelection: document.querySelector('.source-selection')?.textContent ?? '',
                notice: document.querySelector('.session-notice')?.textContent ?? '',
                localError: document.querySelector('.source-location-error')?.textContent ?? '' };
        },
    };
}
