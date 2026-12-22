import { useLayoutEffect, useRef, useState } from 'react';
import { portraitSheet, sheetStyle } from '../../utils/portraitSheets';
import { printShirt } from '../../utils/printShirt';
import '../../styles/shirt.css';

export default function ShirtBack({ player, eager = false, onImageError }) {
  const shot = portraitSheet(player);
  const [image, setImage] = useState(null);
  const print = useRef(null);
  const { name, shirt_number: number, position } = player;

  useLayoutEffect(() => {
    if (image && shot) printShirt(print.current, image, shot, name, number, position === 'GK');
  }, [image, shot, name, number, position]);

  if (!shot) return null;
  return (
    <span className={'shirt-back' + (image ? ' ready' : '')} aria-hidden="true">
      <img src={shot.back} style={sheetStyle(shot)} alt="" fetchPriority={eager ? "high" : "auto"} loading={eager ? 'eager' : 'lazy'}
        onLoad={event => setImage(event.currentTarget)} onError={() => { setImage(null); onImageError?.(); }} />
      <canvas ref={print} className="shirt-print" width="400" height="400" />
    </span>
  );
}
