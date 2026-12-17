# Pip’s voice

Use the [approved Pip voice sample](../assets/sounds/pip-reference-preview.mp3) for Pip’s delivery. It uses Kokoro’s US English af_heart voice, synthesis speed 0.88, and natural pitch at 24 kHz. The first Sprout level 2 Shape Shop question and its choices use the recorded take from this file.

Game and puzzle Speak clips and the voice-setting preview are built with `video/speak.py`. The default playback rate is 1×. Players can choose a different rate in their voice settings. Tour narration uses the same synthesis settings in `video/narration.py`. Lesson read-aloud and Star Watch use a local browser voice.
