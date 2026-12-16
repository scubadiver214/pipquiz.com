// Small, original picture clues for each activity. The text link names the game.
export default function GameArt({ id }: { id: string }) {
  const violet = "#7751cd", yellow = "#ffd477", coral = "#ff907e", mint = "#6bd6bd";
  const art: Record<string, React.ReactNode> = {
    focus: <>
      <path d="m69 70 23 23" strokeWidth="15" stroke={violet}/>
      <circle cx="48" cy="46" r="32" fill="white" stroke={violet} strokeWidth="9"/>
      <path d="m48 25 6 13 15 2-11 10 3 15-13-8-13 8 3-15-11-10 15-2Z" fill={yellow}/>
    </>,
    shapes: <>
      <rect x="13" y="48" width="45" height="45" rx="8" fill={violet} transform="rotate(-9 36 70)"/>
      <circle cx="74" cy="71" r="25" fill={coral}/>
      <path d="M54 10 28 54h53Z" fill={yellow}/>
    </>,
    stopgo: <>
      <rect x="29" y="7" width="54" height="98" rx="20" fill="#45346c"/>
      {[coral, yellow, mint].map((color,i)=><circle key={color} cx="56" cy={28+i*28} r="11" fill={color}/>)}
    </>,
    memory: <>
      <path d="M57 92V53M56 91Q18 90 19 67q26 0 37 24m0 0q40 0 38-26-30 4-38 26" fill={mint}/>
      {[0,60,120,180,240,300].map(a=><circle key={a} cx="56" cy="23" r="14" transform={`rotate(${a} 56 44)`} fill={coral}/>)}
      <circle cx="56" cy="44" r="16" fill={yellow}/>
    </>,
    logic: <>
      <path d="M18 84V27h35v34h39V27" fill="none" stroke={violet} strokeWidth="10" strokeDasharray="7 12"/>
      <circle cx="18" cy="84" r="12" fill={yellow}/><path d="M92 34V10l-23 11Z" fill={coral}/>
    </>,
    math: <>
      {[0,1,2].map(i=><rect key={i} x="13" y={80-i*15} width="60" height="15" rx="7" fill={yellow}/>)}
      <circle cx="68" cy="44" r="32" fill={yellow}/><circle cx="68" cy="44" r="24" fill="#ffac45" stroke="white"/>
      <path d="M68 32v24M56 44h24" strokeWidth="7"/>
    </>,
    hands: <>
      <path d="M46 45V24a6 6 0 0 0-12 0v16-23a6 6 0 0 0-12 0v23-13a6 6 0 0 0-12 0v29q0 21 21 21 12 0 20-15l7-17q2-10-12 0" fill={yellow}/>
      <path d="M70 70V49a6 6 0 0 1 12 0v16-23a6 6 0 0 1 12 0v23-13a6 6 0 0 1 12 0v29q0 21-21 21-12 0-20-15l-7-17q-2-10 12 0" fill={mint}/>
    </>,
    pencil: <>
      <path d="M14 98Q90 78 69 98l29-6" fill="none" stroke={violet}/>
      <path d="m15 83 7-27 51-46 22 23-52 46Z" fill={yellow}/>
      <path d="M22 56 43 79 15 83Z" fill="#fff4da"/><path d="m64 18 10-9 22 23-10 9Z" fill={coral}/>
    </>,
    kindness: <>
      <path d="M56 95Q-6 57 13 28 31 5 56 33 83 5 99 28q19 29-43 67Z" fill={coral}/>
      <path d="M36 47v4m40-4v4M46 60q10 12 20 0" fill="none"/>
    </>,
    story: <>
      <path d="M9 30q24-9 47 4 23-13 47-4v62q-24-7-47 4-23-11-47-4Z" fill={violet}/>
      <path d="M16 19q20-5 40 9 20-14 40-9v62q-21-5-40 8-19-13-40-8ZM56 28v61" fill="white"/>
      <path d="m26 37 18 5m-18 9 18 5m24-15 18-4m-18 17 18-4" stroke={violet}/>
    </>,
  };
  return <svg aria-hidden="true" viewBox="0 0 112 112" stroke="#342553" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">{art[id] ?? art.shapes}</svg>;
}
