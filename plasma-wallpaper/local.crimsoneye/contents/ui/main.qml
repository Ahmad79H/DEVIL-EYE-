import QtQuick
import QtQuick.Window
import org.kde.plasma.plasmoid
import org.kde.plasma.core as PlasmaCore
import QtWebEngine

// Interactive Crimson Eye rendered as the actual desktop wallpaper.
//
// The desktop icon layer sits above the wallpaper and normally eats every
// press. To keep clicks working on the eye, an input overlay is lifted above
// that layer but only *accepts* presses inside the eye's iris circle - every
// other click is passed straight through to the icons.
WallpaperItem {
    id: root

    function eye(js) {
        view.runJavaScript(js);
    }

    WebEngineView {
        id: view
        anchors.fill: parent
        url: "file:///home/ahmad/.local/share/crimson-eye/Crimson%20Eye.html?fps=30&density=1.0"
        backgroundColor: "#050505"
    }

    contextualActions: [
        PlasmaCore.Action {
            text: "Blink"
            onTriggered: eye("document.dispatchEvent(new KeyboardEvent('keydown', {key:'b'}))")
        },
        PlasmaCore.Action {
            text: "Glitch storm"
            onTriggered: eye("document.dispatchEvent(new KeyboardEvent('keydown', {key:'g'}))")
        },
        PlasmaCore.Action {
            text: "Toggle sound"
            onTriggered: eye("document.dispatchEvent(new KeyboardEvent('keydown', {key:'m'}))")
        }
    ]

    // Hover forwarding: hover reaches the wallpaper even under the icons.
    MouseArea {
        anchors.fill: parent
        hoverEnabled: true
        acceptedButtons: Qt.NoButton
        property real lastLog: 0
        onPositionChanged: {
            const x = Math.round(mouse.x);
            const y = Math.round(mouse.y);
            const now = Date.now();
            if (now - lastLog > 1000) {
                lastLog = now;
                console.log("crimson-eye: hover", x, y);
            }
            eye("window.__eyePointer && window.__eyePointer(" + x + "," + y + ")");
        }
    }

    // Press overlay, reparented above the icon layer. Clicks outside the iris
    // are rejected so desktop icons keep working.
    MouseArea {
        id: pressLayer
        acceptedButtons: Qt.LeftButton
        // fraction of the smaller screen dimension that belongs to the eye
        property real eyeRadius: Math.min(width, height) * 0.32
        property real eyeX: width / 2
        property real eyeY: height / 2

        function forward(kind, m) {
            const x = Math.round(m.x);
            const y = Math.round(m.y);
            const button = kind === "mousedown" || kind === "mouseup" ? ",button:0" : "";
            eye("window.dispatchEvent(new MouseEvent('" + kind + "', {clientX:" + x + ",clientY:" + y + button + ",bubbles:true}))");
        }

        onPressed: (mouse) => {
            const dx = mouse.x - eyeX;
            const dy = mouse.y - eyeY;
            if (dx * dx + dy * dy > eyeRadius * eyeRadius) {
                mouse.accepted = false;  // not on the eye: let the icons have it
                return;
            }
            console.log("crimson-eye: press", Math.round(mouse.x), Math.round(mouse.y));
            forward("mousedown", mouse);
        }
        onReleased: (mouse) => {
            const dx = mouse.x - eyeX;
            const dy = mouse.y - eyeY;
            if (dx * dx + dy * dy > eyeRadius * eyeRadius) {
                mouse.accepted = false;
                return;
            }
            forward("mouseup", mouse);
        }

        Component.onCompleted: {
            const ci = root.Window.window.contentItem;
            pressLayer.parent = ci;
            pressLayer.anchors.fill = ci;
            pressLayer.z = 1e6;
        }
        Component.onDestruction: pressLayer.destroy()
    }
}
