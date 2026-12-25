// The print on the ball: three stars, a name and a town in front, and whose turn it is on the back.
// The front goes into the red channel, the back into the green one.

const FACE = '"Schibsted Grotesk", Arial, sans-serif';

export function drawStamp(serve) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2048;
  const x = canvas.getContext('2d');
  x.fillStyle = '#000';
  x.fillRect(0, 0, 2048, 2048);
  x.scale(4, 4);
  x.textAlign = 'center';
  x.globalCompositeOperation = 'lighter';
  const print = (text, y, size, widest) => {
    x.font = `700 ${size}px ${FACE}`;
    x.letterSpacing = '1px';
    x.fillText(text, 256, y, widest);
  };

  x.fillStyle = '#f00';
  for (const dx of [-58, 0, 58]) {
    x.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 10 : 25;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      x.lineTo(256 + dx + r * Math.cos(a), 190 + r * Math.sin(a));
    }
    x.fill();
  }
  print('CHINMAYA', 284, 60, 330);
  print('HEILBRONN', 327, 29, 300);

  x.fillStyle = '#0f0';
  const [first, second] = serve.split(' ');
  print(first, 252, 62, 330);
  print(second, 316, 62, 340);
  return canvas;
}
