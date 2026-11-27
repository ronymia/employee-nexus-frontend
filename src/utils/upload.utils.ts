const getApiBaseUrl = (): string => {
  return process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";
};

const extractErrorMessage = async (
  response: Response,
  fallbackMessage: string,
): Promise<string> => {
  try {
    const errorData = await response.json();
    if (Array.isArray(errorData?.message)) {
      return errorData.message.join(", ");
    }
    if (typeof errorData?.message === "string" && errorData.message) {
      return errorData.message;
    }
  } catch {
    // Ignore JSON parse errors on non-JSON error responses
  }
  return fallbackMessage;
};

/**
 * Upload a profile picture to POST /profiles/upload-picture
 * Returns the uploaded public URL (`profilePicturePath`).
 */
export const uploadProfilePicture = async (
  file: File,
  token: string,
): Promise<string> => {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${getApiBaseUrl()}/profiles/upload-picture`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const message = await extractErrorMessage(
      response,
      "Failed to upload profile picture",
    );
    throw new Error(message);
  }

  const result = await response.json();
  if (!result?.profilePicturePath) {
    throw new Error("Profile picture upload did not return a file URL");
  }

  return result.profilePicturePath;
};

/**
 * Upload a single leave attachment to POST /leaves/upload-attachment
 * Returns the uploaded public URL (`attachmentPath`).
 */
export const uploadLeaveAttachment = async (
  file: File,
  token: string,
): Promise<string> => {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${getApiBaseUrl()}/leaves/upload-attachment`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const message = await extractErrorMessage(
      response,
      `Failed to upload leave attachment: ${file.name}`,
    );
    throw new Error(message);
  }

  const result = await response.json();
  if (!result?.attachmentPath) {
    throw new Error("Leave attachment upload did not return a file URL");
  }

  return result.attachmentPath;
};

/**
 * Upload one or more leave attachments.
 * - 1 file: uses POST /leaves/upload-attachment
 * - 2-5 files: uses POST /leaves/upload-attachments
 * Returns an array of uploaded public URLs.
 */
export const uploadLeaveAttachments = async (
  files: File[],
  token: string,
): Promise<string[]> => {
  if (!files || files.length === 0) {
    return [];
  }

  if (files.length === 1) {
    const attachmentPath = await uploadLeaveAttachment(files[0], token);
    return [attachmentPath];
  }

  const formData = new FormData();
  files.forEach((file) => {
    formData.append("files", file);
  });

  const response = await fetch(`${getApiBaseUrl()}/leaves/upload-attachments`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const message = await extractErrorMessage(
      response,
      "Failed to upload leave attachments",
    );
    throw new Error(message);
  }

  const result = await response.json();
  if (!Array.isArray(result?.attachments)) {
    throw new Error("Leave attachments upload did not return file URLs");
  }

  return result.attachments;
};

/**
 * Safely parse a leave's `attachments` field (JSON-stringified string[] or raw string) into string[].
 */
export const parseLeaveAttachments = (
  attachments?: string | string[] | null,
): string[] => {
  if (!attachments) return [];
  if (Array.isArray(attachments)) {
    return attachments.filter(
      (item): item is string => typeof item === "string" && item.trim() !== "",
    );
  }

  try {
    const parsed = JSON.parse(attachments);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is string =>
          typeof item === "string" && item.trim() !== "",
      );
    }
    if (typeof parsed === "string" && parsed.trim() !== "") {
      return [parsed];
    }
    return [];
  } catch {
    return attachments.trim() !== "" ? [attachments] : [];
  }
};
