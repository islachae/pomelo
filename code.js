"use strict";
// Install the receiver before opening the iframe. Repeated ready requests are safe.
let sequence = 0;
let uiSession = '';
function anchorFor(node) {
    let frame = node;
    while (frame && frame.type !== 'FRAME')
        frame = frame.parent;
    if (!frame || frame.type !== 'FRAME')
        return null;
    const t = node.absoluteTransform;
    const f = frame.absoluteTransform;
    const x = t[0][0] * node.width / 2 + t[0][1] * node.height / 2 + t[0][2] - f[0][2];
    const y = t[1][0] * node.width / 2 + t[1][1] * node.height / 2 + t[1][2] - f[1][2];
    const det = f[0][0] * f[1][1] - f[0][1] * f[1][0];
    if (Math.abs(det) < 1e-10)
        return null;
    return { node_id: frame.id, node_offset: {
            x: (f[1][1] * x - f[0][1] * y) / det,
            y: (-f[1][0] * x + f[0][0] * y) / det,
        } };
}
function frameNameFor(node) {
    let frame = node;
    while (frame && frame.type !== 'FRAME')
        frame = frame.parent;
    return frame?.type === 'FRAME' ? frame.name : null;
}
function selectionSnapshot() {
    return {
        timestamp: new Date().toISOString(),
        pageId: figma.currentPage.id,
        nodes: figma.currentPage.selection.map(node => ({
            name: node.name, id: node.id, type: node.type, frameName: frameNameFor(node),
            boundingBox: node.absoluteBoundingBox,
            commentAnchor: anchorFor(node),
        })),
    };
}
function publishSelection(reason = 'selectionchange') {
    figma.ui.postMessage({ type: 'selection', session: uiSession, sequence: ++sequence, reason, snapshot: selectionSnapshot() });
}
// Bring a note's frame into view and select it, so it is clear on the canvas which frame the note is about.
// The selection change is published like any other, so it is recorded in selection history.
async function focusNode(id) {
    const node = await figma.getNodeByIdAsync(id);
    if (!node || node.type === 'DOCUMENT' || node.type === 'PAGE') {
        figma.ui.postMessage({ type: 'focus-result', session: uiSession, ok: false });
        return;
    }
    let page = node;
    while (page && page.type !== 'PAGE')
        page = page.parent;
    if (page && page.type === 'PAGE' && page.id !== figma.currentPage.id)
        await figma.setCurrentPageAsync(page);
    figma.currentPage.selection = [node];
    figma.viewport.scrollAndZoomIntoView([node]);
    figma.ui.postMessage({ type: 'focus-result', session: uiSession, ok: true, name: node.name });
}
figma.ui.onmessage = (message) => {
    if (!message || typeof message !== 'object')
        return;
    if (message.type === 'ready') {
        uiSession = typeof message.session === 'string' ? message.session : '';
        publishSelection('ready-ack');
    }
    if (message.type === 'open-helper' && message.session === uiSession)
        figma.openExternal('http://localhost:4318');
    if (message.type === 'set-compact' && message.session === uiSession && typeof message.compact === 'boolean') {
        figma.ui.resize(message.compact ? 80 : 480, message.compact ? 190 : 760);
    }
    if (message.type === 'focus-node' && message.session === uiSession && typeof message.nodeId === 'string' && /^[0-9:;I-]+$/.test(message.nodeId)) {
        void focusNode(message.nodeId);
    }
    if (message.type === 'capture-comment-target') {
        figma.ui.postMessage({ type: 'comment-target', session: uiSession, requestId: message.requestId, snapshot: selectionSnapshot() });
    }
};
figma.on('selectionchange', () => publishSelection());
figma.on('currentpagechange', () => publishSelection('currentpagechange'));
figma.showUI(__html__, { width: 480, height: 760, themeColors: true });
// No closePlugin: keep canvas interaction active.
