import React, { useMemo } from 'react';

export const Greeting: React.FC = () => {
  const greetingText = useMemo(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) {
      return 'Morning, how are things?';
    } else if (hour >= 12 && hour < 18) {
      return 'Afternoon, how are things?';
    } else {
      return 'Evening, how are things?';
    }
  }, []);

  return (
    <h1 className="font-editorial text-[30px] sm:text-[38px] md:text-[44px] font-normal text-[#f2f4f1] tracking-normal text-center select-none antialiased leading-[1.12]">
      {greetingText}
    </h1>
  );
};
