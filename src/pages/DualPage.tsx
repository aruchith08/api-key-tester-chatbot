import React from 'react';
import { DualChatWorkspace } from '../components/DualChat/DualChatWorkspace';

export const DualPage: React.FC = () => {
  return (
    <div className="flex-1 flex flex-col w-full bg-[#111312]">
      <DualChatWorkspace />
    </div>
  );
};

export default DualPage;
