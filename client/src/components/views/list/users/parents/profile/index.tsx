import {
  User,
  Phone,
  RollerCoaster,
  MessageCircle,
} from "lucide-react";
import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";

import Loading from "./loading";
import { TUser } from "@/interfaces/user";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import noUser from "@/assets/icons/no-user.svg";
import Section from "@/components/layout/section";
import { useParentsService } from "@/services/users/parents";

const ParentProfileView: React.FC = () => {
  const { t } = useTranslation()
  const user = useAuthUser() as TUser;
  const { getParentById } = useParentsService();

  const { data: parentData, isLoading, isError } = getParentById;

  if (isError || (!parentData && !isLoading)) {
    return (
      <Section id='parent-profile-page'>
        <div className='grid grid-cols-1 gap-6 w-full min-h-[400px] place-items-center'>
          <Card className='text-center p-8'>
            <p className='text-muted-foreground'>Parent not found.</p>
          </Card>
        </div>
      </Section>
    );
  }

  return (
    <Section id='parent-profile-page'>
      {isLoading ? (
        <Loading />
      ) : (
        <div className='grid grid-cols-1 gap-6 w-full'>
          {/* Profile Card */}
          <Card className='relative px-6 py-8 flex flex-col lg:flex-row items-center lg:items-start gap-4 sm:gap-6 md:gap-8 shadow-lg'>
            {/* Profile Photo */}
            <div className='center w-[150px] min-w-[150px] h-[150px] min-h-[150px] lg:w-[200px] lg:min-w-[200px] lg:h-[200px] lg:min-h-[200px] rounded-full overflow-hidden'>
              <img
                src={parentData?.profilePhoto || noUser}
                alt='Parent profile'
                loading='lazy'
                className='w-full h-full object-cover'
              />
            </div>

            {(user?.role === "admin" || user?.role === "super-admin") && (
              <div className='absolute right-5 top-5 active:scale-[0.97] flex items-center gap-3'>
                <span className='rounded-full bg-muted/50 px-2 py-1 text-xs text-muted-foreground'>
                  Maintained by admin
                </span>
              </div>
            )}

            {/* Profile Details */}
            <div className='flex-grow'>
              <h3 className='text-2xl font-bold text-center lg:text-left'>
                {parentData?.fullName || "No Name Available"}
              </h3>
              <p className='text-sm font-normal text-center lg:text-left mt-2 max-w-[90%] mx-auto lg:mx-0'>
                {parentData?.bio?.length
                  ? parentData?.bio
                  : t('parents_list_profile.bio')
                }
              </p>

              {/* Info List */}
              <ul className='mt-4 space-y-3 text-muted-foreground'>
                <li className='flex items-center gap-3'>
                  <RollerCoaster className='text-primary' />
                  <span className='uppercase'>
                    {t(`parents_list_profile.${parentData?.role}`) || "Parent"}
                  </span>
                </li>
                <li className='flex items-center gap-3'>
                  <MessageCircle className='text-primary' />
                  <span>@{parentData?.username || "No Username"}</span>
                </li>
                <li className='flex items-center gap-3'>
                  <Phone className='text-primary' />
                  <span>{parentData?.phoneNumber || "No Phone Number"}</span>
                </li>
                <li className='flex items-center gap-2'>
                  <User className='text-primary' />
                  {t('parents_list_profile.children')}:
                  {parentData?.children
                    ? parentData?.children?.map(
                        (
                          child: { _id: string; fullName: string },
                          index: number
                        ) => (
                          <div>
                            <Link
                              to={`/list/students/${child?._id}`}
                              className='hover:underline hover:text-primary'
                            >
                              {child?.fullName}
                            </Link>
                            {index !== parentData?.children?.length - 1 && ","}
                          </div>
                        )
                      )
                    : 0}
                </li>
              </ul>
            </div>
          </Card>

          {/* Linked Children & Account Summary */}
          <Card className='p-6'>
            <div className='mb-4 flex flex-wrap items-center justify-between gap-3'>
              <div>
                <h3 className='font-display text-base font-bold tracking-tight text-foreground'>
                  Family & Account Summary
                </h3>
                <p className='text-xs text-muted-foreground'>
                  Connected students and direct communication
                </p>
              </div>
              <Button variant='outline' size='sm' asChild>
                <Link to='/list/messages'>Message Parent</Link>
              </Button>
            </div>
            {parentData?.children?.length ? (
              <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'>
                {parentData.children.map((child: { _id: string; fullName: string }) => (
                  <Link
                    key={child._id}
                    to={`/list/students/${child._id}`}
                    className='glass-subtle flex items-center gap-3 rounded-2xl p-3.5 transition-colors hover:border-[hsl(var(--accent-primary)/0.4)]'
                  >
                    <span className='grid size-9 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary'>
                      {child.fullName?.charAt(0) || "S"}
                    </span>
                    <div className='min-w-0'>
                      <p className='truncate text-sm font-semibold text-foreground'>{child.fullName}</p>
                      <p className='text-xs text-muted-foreground'>View student profile</p>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className='text-sm text-muted-foreground'>No students linked to this parent account.</p>
            )}
          </Card>
        </div>
      )}
    </Section>
  );
};

export default ParentProfileView;
