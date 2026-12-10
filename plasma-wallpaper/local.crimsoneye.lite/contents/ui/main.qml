import QtQuick
import QtQuick.Window
import org.kde.plasma.plasmoid
import org.kde.plasma.core as PlasmaCore
import "eye.js" as Eye

// Crimson Eye Lite - native ASCII eye wallpaper.
// No WebEngine, no images, no shaders: one Canvas, one Timer, pure JS math.
WallpaperItem {
    id: root

    readonly property int cfgCols: {
        var c = root.configuration ? root.configuration.Cols : undefined;
        return (c === undefined || c === null) ? 80 : c;
    }
    readonly property int cfgFps: {
        var f = root.configuration ? root.configuration.Fps : undefined;
        return (f === undefined || f === null) ? 15 : f;
    }
    readonly property bool cfgMono: {
        var m = root.configuration ? root.configuration.Mono : undefined;
        return m === true;
    }


    property var eyeState: null
    property real cellW: 8
    property real cellH: 16
    property real storm: 0
    property real shakeX: 0
    property real shakeY: 0
    property var clickTimes: []
    property real blinkAt: -100
    property real pointerX: 0
    property real pointerY: 0
    property real pointerAt: -100
    property real lastTick: 0

    function rebuild() {
        if (width < 10 || height < 10) return;
        var cols = Math.max(24, Math.min(240, root.cfgCols));
        var cw = width / cols;
        var ch = cw * 2.0;
        var rows = Math.max(8, Math.floor(height / ch));
        root.cellW = cw;
        root.cellH = ch;
        root.eyeState = Eye.createState(cols, rows, ch / cw);
        canvas.requestPaint();
    }

    function poke(mx, my) {
        var now = Date.now() / 1000;
        root.pointerX = mx;
        root.pointerY = my;
        root.pointerAt = now;
        root.clickTimes = root.clickTimes.filter(function (t) { return now - t < 1.4; });
        root.clickTimes.push(now);
        root.shakeX = (Math.random() - 0.5) * 0.05;
        root.shakeY = (Math.random() - 0.5) * 0.03;
        if (root.clickTimes.length >= 4) root.storm = 1.8;
        else if (root.storm <= 0) root.storm = 0.12;
        canvas.requestPaint();
    }

    onWidthChanged: rebuild()
    onHeightChanged: rebuild()
    Component.onCompleted: rebuild()
    onCfgColsChanged: rebuild()
    onCfgMonoChanged: canvas.requestPaint()

    Canvas {
        id: canvas
        anchors.fill: parent
        renderTarget: Canvas.FramebufferObject

        onPaint: {
            if (!root.eyeState) return;
            var ctx = getContext("2d");
            var now = Date.now() / 1000;
            var pointer = null;
            if (now - root.pointerAt < 2.5) {
                pointer = [
                    (root.pointerX / Math.max(1, root.width) - 0.5) * 0.12,
                    (root.pointerY / Math.max(1, root.height) - 0.5) * 0.06
                ];
            }
            Eye.render(ctx, root.eyeState, now, {
                width: width,
                height: height,
                cellW: root.cellW,
                cellH: root.cellH,
                mono: root.cfgMono,
                storm: root.storm,
                shakeX: root.shakeX,
                shakeY: root.shakeY,
                blinkAt: root.blinkAt,
                pointer: pointer
            });
        }
    }

    Timer {
        interval: Math.max(33, 1000 / Math.max(1, root.cfgFps))
        running: root.visible
        repeat: true
        onTriggered: {
            var now = Date.now() / 1000;
            var dt = root.lastTick ? Math.min(0.25, now - root.lastTick) : 0.05;
            root.lastTick = now;
            if (root.storm > 0) root.storm = Math.max(0, root.storm - dt);
            root.shakeX *= 0.86;
            root.shakeY *= 0.86;
            canvas.requestPaint();
        }
    }

    contextualActions: [
        PlasmaCore.Action {
            text: "Blink"
            onTriggered: root.blinkAt = Date.now() / 1000
        },
        PlasmaCore.Action {
            text: "Glitch storm"
            onTriggered: root.storm = 1.8
        }
    ]

    // Hover reaches the wallpaper under the icons.
    MouseArea {
        anchors.fill: parent
        hoverEnabled: true
        acceptedButtons: Qt.NoButton
        onPositionChanged: {
            root.pointerX = mouse.x;
            root.pointerY = mouse.y;
            root.pointerAt = Date.now() / 1000;
        }
    }

    // Press overlay, lifted above the icon layer but only accepting presses
    // inside the iris, so desktop icons keep working everywhere else.
    MouseArea {
        id: pressLayer
        acceptedButtons: Qt.LeftButton
        property real eyeRadius: Math.min(width, height) * 0.32
        property real eyeX: width / 2
        property real eyeY: height / 2

        onPressed: (mouse) => {
            var dx = mouse.x - eyeX;
            var dy = mouse.y - eyeY;
            if (dx * dx + dy * dy > eyeRadius * eyeRadius) {
                mouse.accepted = false;
                return;
            }
            root.poke(mouse.x, mouse.y);
        }

        Component.onCompleted: {
            var ci = root.Window.window.contentItem;
            pressLayer.parent = ci;
            pressLayer.anchors.fill = ci;
            pressLayer.z = 1e6;
        }
        Component.onDestruction: pressLayer.destroy()
    }
}
