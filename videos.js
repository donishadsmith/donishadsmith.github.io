const VIDEOS_ACTIVITY = localStorage.getItem("videos_activity") || "on";
const VIDEOS = document.querySelectorAll('video');
const PLAY = document.getElementById("play");
const PAUSE = document.getElementById("pause");

function toggle_videos (playing) {
    VIDEOS.forEach((video) => {
        if (playing) {
            video.play();
        } else {
            video.pause();
        }
    });
}

PLAY.hidden = VIDEOS_ACTIVITY === "on";
PAUSE.hidden = VIDEOS_ACTIVITY === "off";

toggle_videos(VIDEOS_ACTIVITY === "on");

document.querySelector(".menu_bar").addEventListener("click", (event) => {
    const button = event.target.closest("#play, #pause");

    if (!button) {
        return;
    }

    const playing = button === PLAY;
    PLAY.hidden = playing;
    PAUSE.hidden = !playing;

    toggle_videos(playing);

    localStorage.setItem("videos_activity", playing ? "on": "off");
})