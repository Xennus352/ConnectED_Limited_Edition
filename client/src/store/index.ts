import { configureStore } from "@reduxjs/toolkit";
import {
  theme,
  userFormModal,
  examFormModal,
  classFormModal,
  eventFormModal,
  lessonFormModal,
  subjectFormModal,
  assignmentFormModal,
  announcementFormModal,
  bookDetailsModal,
  roomFormModal,
  fleetFormModal,
  auth,
} from "./slices";

export const store = configureStore({
  reducer: {
    theme,
    userFormModal,
    examFormModal,
    eventFormModal,
    classFormModal,
    lessonFormModal,
    subjectFormModal,
    bookDetailsModal,
    assignmentFormModal,
    announcementFormModal,
    roomFormModal,
    fleetFormModal,
    auth,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;