# Header and player UX

Header: play-circle icon + **Watch the Tour**; desktop header and mobile navigation. Public and authenticated entry where appropriate. Open a modal/drawer/dedicated route consistent with existing conventions. Avoid interfering with active gameplay; preserve state and follow existing navigation guards. No forced onboarding or autoplay sound.

Conceptual layout:
```
Welcome to PipQuiz!                         [Close]
+-------------------------------------------------+
|             PipQuiz video / poster              |
|              Hi! I'm Pip!   [Play]              |
+-------------------------------------------------+
[Play] [Volume] 0:00 / 3:45 [CC] [1x] [Fullscreen]
|------|--------|----------|------|------|--------|
Explore the chapters
> 0:00 Welcome to PipQuiz
  0:20 Explore the Games
  0:50 Let's Play
  1:30 Meet Your Learning Buddy
  2:00 Rewards and Achievements
  2:30 Your Learning Journey
  3:00 Just for Parents
  3:30 Ready, Set, PipQuiz!
[Previous] [Next] [Restart] [Transcript]
[Start Playing / Explore Games / relevant account CTA]
```

Use the actual PipQuiz branding and mascot, not the conceptual sketch. Make chapter controls real accessible buttons, highlight current chapter, support timeline markers, seek, keyboard, play/pause, mute/volume, elapsed/duration, fullscreen, speed, closed captions, transcript, resume/restart and close. Persist position locally or via an existing appropriate preference mechanism, scoped by media version. Do not auto-resume playback with sound. On close, pause media and restore focus. On narrow screens stack chapter list beneath video; avoid horizontal overflow. Handle native platform limitations gracefully.

Use context-aware CTA: Start Playing, Explore Games, View My Progress or Parent Dashboard only where relevant to the user and supported. No unauthorized parent access. Captions must not obscure important UI; provide readable transcript and static alternative. Keep animation gentle, one focal point at a time: smooth pan/zoom, animated pointers, spring entrances, progressive speech bubbles, visual math explanations, animated progress and charts, restrained celebrations.
