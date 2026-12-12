import React from "react";
import { Theme } from "@/components/constants";

import { GrAnnounce } from "react-icons/gr";
import {
  IoChatbubbleEllipsesOutline,
  IoNotificationsOutline,
} from "react-icons/io5";
import { UserInfo } from "./customs";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LanguageToggle } from "@/components/ui/glass/navbar/LanguageToggle";

const NavActions: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <div className='flex items-center gap-2'>
      <div className='flex items-center gap-3 mr-2'>
        <Button variant='ghost' size='icon' aria-label={t("app_sidebar.ai_assistant", "AI Assistant")} title={t("app_sidebar.ai_assistant", "AI Assistant")} onClick={() => navigate('/ai')}><Sparkles className='h-5 w-5 text-primary' /></Button>
        <IoNotificationsOutline className='w-[26px] h-[26px]' onClick={() => navigate('/list/events')} />
        <IoChatbubbleEllipsesOutline className='w-[26px] h-[26px]' onClick={() => navigate('/list/messages')} />
        <GrAnnounce className='w-[26px] h-[26px]' onClick={() => navigate('/list/announcements')} />
      </div>
      <div className='hidden md:flex items-center gap-2'>
        <LanguageToggle />
        <Theme />
      </div>
      <UserInfo />
    </div>
  );
};

export default NavActions;
