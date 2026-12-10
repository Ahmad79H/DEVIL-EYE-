import QtQuick
import QtQuick.Controls as QQC2
import org.kde.kirigami as Kirigami

Kirigami.FormLayout {
    id: root
    twinFormLayouts: parentLayout

    property alias cfg_Cols: cols.value
    property alias cfg_Fps: fps.value
    property alias cfg_Mono: mono.checked

    QQC2.SpinBox {
        id: cols
        Kirigami.FormData.label: "Character columns:"
        from: 32
        to: 240
        stepSize: 8
    }
    QQC2.SpinBox {
        id: fps
        Kirigami.FormData.label: "Frames per second:"
        from: 5
        to: 30
    }
    QQC2.CheckBox {
        id: mono
        text: "Monochrome (white on black)"
    }
}
