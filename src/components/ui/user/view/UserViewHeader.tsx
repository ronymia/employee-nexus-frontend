"use client";

import { useState } from "react";
import dayjs from "dayjs";
import ImageUploader from "../../uploader/ImageUploader";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { IUser } from "@/types";
import { useMutation } from "@apollo/client/react";
import { GET_MY_PROFILE, UPDATE_PROFILE } from "@/graphql/profile.api";
import { GET_EMPLOYEE_BY_ID } from "@/graphql/employee.api";
import useAppStore from "@/hooks/useAppStore";
import { uploadProfilePicture } from "@/utils/upload.utils";
import { showToast } from "@/components/ui/CustomToast";

dayjs.extend(customParseFormat);

interface ProfileHeaderProps {
  user: IUser;
}

export default function ProfileHeader({ user }: ProfileHeaderProps) {
  const token = useAppStore((state) => state.token);
  const currentUser = useAppStore((state) => state.user);
  const setUser = useAppStore((state) => state.setUser);
  const [isUploading, setIsUploading] = useState(false);
  const [uploaderKey, setUploaderKey] = useState(0);

  const [updateProfile, { loading: isUpdatingProfile }] = useMutation(
    UPDATE_PROFILE,
    {
      awaitRefetchQueries: true,
      refetchQueries: [
        { query: GET_EMPLOYEE_BY_ID, variables: { id: Number(user?.id) } },
        ...(Number(currentUser?.id) === Number(user?.id)
          ? [{ query: GET_MY_PROFILE }]
          : []),
      ],
    },
  );

  const handleProfilePictureUpload = async (file: File) => {
    if (!file || !user?.id) return;

    try {
      setIsUploading(true);
      const profilePicturePath = await uploadProfilePicture(file, token);

      await updateProfile({
        variables: {
          updateProfileInput: {
            userId: Number(user.id),
            profilePicture: profilePicturePath,
          },
        },
      });

      if (Number(currentUser?.id) === Number(user.id) && currentUser) {
        setUser({
          ...currentUser,
          profile: {
            ...currentUser.profile,
            profilePicture: profilePicturePath,
          },
        });
      }

      showToast.success(
        "Updated!",
        "Profile picture has been updated successfully",
      );
    } catch (error: any) {
      console.error("Profile picture upload error:", error);
      // Revert local preview on failure
      setUploaderKey((prev) => prev + 1);
      showToast.error(
        "Upload Failed",
        error?.message || "Failed to upload profile picture",
      );
    } finally {
      setIsUploading(false);
    }
  };

  const emp = user;

  return (
    <div className="p-3 bg-white">
      <div className="w-full">
        {/* Avatar and Basic Info */}
        <div className="shadow-md rounded-xl text-base-300 p-6 md:p-8 bg-linear-to-tr from-primary to-primary/50 relative">
          {/* Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
            {/* Avatar Section */}
            <div className="flex flex-col items-center gap-4 justify-center">
              <div className="shrink-0">
                <ImageUploader
                  key={uploaderKey}
                  name={`Profile`}
                  type="circular"
                  defaultImage={user?.profile?.profilePicture || ""}
                  handleGetImage={handleProfilePictureUpload}
                  isLoading={isUploading || isUpdatingProfile}
                />
              </div>
              <div className="text-center lg:text-left">
                <h2 className="text-xl md:text-2xl font-bold text-base-300 mb-1">
                  {emp?.profile?.fullName}
                </h2>
                <p className="text-sm text-base-300/80 font-medium">
                  {emp?.employee?.designation?.name}
                </p>
                <p className="text-xs text-base-300/70">
                  {emp?.employee?.employmentStatus?.name}
                </p>
              </div>
            </div>

            {/* Employee Details */}
            <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3">
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-base-300/60 font-medium uppercase tracking-wide">
                    Employee ID
                  </label>
                  <p className="text-sm font-semibold text-base-300">
                    {emp?.employee?.employeeId}
                  </p>
                </div>
                <div>
                  <label className="text-xs text-base-300/60 font-medium uppercase tracking-wide">
                    Phone
                  </label>
                  <p className="text-sm font-semibold text-base-300">
                    {emp?.profile?.phone}
                  </p>
                </div>
                <div>
                  <label className="text-xs text-base-300/60 font-medium uppercase tracking-wide">
                    Email
                  </label>
                  <a
                    href={`mailto:${emp?.email}`}
                    className="text-sm font-semibold text-base-300 hover:underline block truncate"
                  >
                    {emp?.email}
                  </a>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs text-base-300/60 font-medium uppercase tracking-wide">
                    Date of Birth
                  </label>
                  <p className="text-sm font-semibold text-base-300">
                    {dayjs(emp?.profile?.dateOfBirth).format("DD MMM, YYYY")}
                  </p>
                </div>
                <div>
                  <label className="text-xs text-base-300/60 font-medium uppercase tracking-wide">
                    Department
                  </label>
                  <p className="text-sm font-semibold text-base-300">
                    {emp?.employee?.department?.name}
                  </p>
                </div>
                <div>
                  <label className="text-xs text-base-300/60 font-medium uppercase tracking-wide">
                    Gender
                  </label>
                  <p className="text-sm font-semibold text-base-300">
                    {emp?.profile?.gender}
                  </p>
                </div>
              </div>

              <div>
                <label className="text-xs text-base-300/60 font-medium uppercase tracking-wide">
                  Joined At
                </label>
                <p className="text-sm font-semibold text-base-300">
                  {dayjs(emp?.employee?.joiningDate).format("DD MMM, YYYY")}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
