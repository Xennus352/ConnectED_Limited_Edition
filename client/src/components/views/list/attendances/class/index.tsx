import React, { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";

/** Legacy class-taking URL now opens the unified attendance workspace. */
const ClassAttendancePageView: React.FC = () => {
  const { classId } = useParams();
  const navigate = useNavigate();

  useEffect(() => {
    if (classId) navigate(`/list/attendances?class=${encodeURIComponent(classId)}`, { replace: true });
    else navigate("/list/attendances", { replace: true });
  }, [classId, navigate]);

  return <p className="p-6 text-sm text-muted-foreground">Opening attendance workspace…</p>;
};

export default ClassAttendancePageView;
