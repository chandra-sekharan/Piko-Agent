import { useEffect, useState } from 'react';
import idleAnimation from '../../../assets/animations/idle.gif';
import Card from './card';

function PikoLauncher() {
  const [pikoOpen, setPikoOpen] = useState(false);

  // Piko can also be hidden from its own right-click menu, so follow the
  // main process rather than tracking clicks here.
  useEffect(() => {
    window.piko.piko.isOpen().then(setPikoOpen);
    return window.piko.piko.onVisibilityChange(setPikoOpen);
  }, []);

  const togglePiko = () => {
    if (pikoOpen) {
      window.piko.piko.close();
    } else {
      window.piko.piko.launch();
    }
  };

  return (
    <Card className="mt-3 flex items-center gap-4">
      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#F3F0FF]">
        <img src={idleAnimation} alt="" draggable={false} className="h-full w-full object-contain" />
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-semibold text-[#302C39]">
          {pikoOpen ? 'Piko is on your desktop' : 'Bring Piko to your desktop'}
        </p>
        <p className="mt-0.5 text-[10px] text-[#716C79]">
          {pikoOpen
            ? 'Click Piko to chat, drag to move. Right-click Piko to hide.'
            : 'Piko floats above your other windows, ready when you need help.'}
        </p>
      </div>

      <button
        type="button"
        onClick={togglePiko}
        className={`flex h-8 shrink-0 items-center gap-1.5 rounded-[6px] px-3.5 text-[11px] font-medium transition ${
          pikoOpen
            ? 'border border-[#DED9E5] text-[#45414E] hover:bg-[#F8F6FB]'
            : 'bg-[#6342ED] text-white hover:bg-[#5635DF]'
        }`}
      >
        {pikoOpen ? 'Hide Piko' : 'Launch Piko'}
      </button>
    </Card>
  );
}

export default PikoLauncher;
