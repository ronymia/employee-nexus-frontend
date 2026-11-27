import { Controller, useFormContext } from "react-hook-form";
import { getErrorMessageByPropertyName } from "@/utils/schema-validator";
import { useEffect, useMemo, useState } from "react";
import { IoCloudUploadSharp } from "react-icons/io5";
import { RxCross2 } from "react-icons/rx";
import FieldLabel from "./components/FieldLabel";

interface ICustomFileUploaderProps {
  dataAuto?: string;
  id?: string;
  name: string;
  label?: string;
  required?: boolean;
  disabled?: boolean;
  accept?: string;
  labelClassName?: string;
  wrapperClassName?: string;
  multiple?: boolean;
  maxFiles?: number;
}

type FileOrPath = File | string;

const isImagePath = (path: string): boolean => {
  const cleanPath = path.split("?")[0].toLowerCase();
  return /\.(png|jpe?g|gif|webp|bmp|svg)$/.test(cleanPath);
};

const isPdfPath = (path: string): boolean => {
  const cleanPath = path.split("?")[0].toLowerCase();
  return cleanPath.endsWith(".pdf");
};

const resolvePathUrl = (path: string): string => {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";
  return `${apiUrl}${path}`;
};

const getItemDisplayName = (item: FileOrPath): string => {
  if (item instanceof File) return item.name;
  const withoutQuery = item.split("?")[0];
  return withoutQuery.split("/").pop() || item;
};

function FilePreviewCard({
  item,
  onRemove,
  disabled,
}: {
  item: FileOrPath;
  onRemove: () => void;
  disabled: boolean;
}) {
  const objectUrl = useMemo(() => {
    if (item instanceof File && item.type.startsWith("image/")) {
      return URL.createObjectURL(item);
    }
    return null;
  }, [item]);

  useEffect(() => {
    return () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [objectUrl]);

  const isFile = item instanceof File;
  const isImg = isFile ? item.type.startsWith("image/") : isImagePath(item);
  const isPdf = isFile ? item.type === "application/pdf" : isPdfPath(item);
  const previewSrc = isFile ? objectUrl : resolvePathUrl(item);
  const displayName = getItemDisplayName(item);

  return (
    <div className="flex flex-col items-center relative">
      <div className="relative w-[100px] h-[100px] shadow-md rounded-xl group flex justify-center items-center overflow-hidden bg-base-100 border border-base-300">
        {isImg && previewSrc ? (
          <img
            src={previewSrc}
            alt={displayName}
            className="h-full w-full object-cover rounded-xl"
          />
        ) : isPdf ? (
          <div className="flex flex-col items-center">
            <span className="text-2xl">📄</span>
            <span className="text-xs mt-1">PDF</span>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <span className="text-2xl">📎</span>
            <span className="text-xs mt-1">File</span>
          </div>
        )}

        {!disabled && (
          <button
            type="button"
            className="absolute top-1 right-1 hover:scale-110 duration-200 flex justify-center items-center bg-error w-6 h-6 rounded-full overflow-hidden shadow-md cursor-pointer"
            onClick={onRemove}
            title="Remove file"
          >
            <RxCross2 className="text-base-300 text-xs" />
          </button>
        )}
      </div>
      <span
        className="text-xs text-gray-600 mt-1 max-w-[100px] truncate"
        title={displayName}
      >
        {displayName}
      </span>
    </div>
  );
}

export default function CustomFileUploader({
  dataAuto = "file-uploader",
  id,
  name,
  label,
  required = false,
  disabled = false,
  accept = ".png,.jpg,.jpeg,.pdf",
  labelClassName = "",
  wrapperClassName = "",
  multiple = false,
  maxFiles = 5,
}: ICustomFileUploaderProps) {
  const {
    control,
    formState: { errors },
  } = useFormContext();

  const errorMessage = getErrorMessageByPropertyName(errors, name);
  const [dragOver, setDragOver] = useState(false);

  return (
    <div
      data-auto={`${dataAuto}-wrapper`}
      className={`relative flex flex-col justify-start gap-2 ${wrapperClassName}`}
    >
      {/* LABEL */}
      {label ? (
        <FieldLabel
          key={`${name}-fieldLabel`}
          htmlFor={id ? id : name}
          dataAuto={`${dataAuto}`}
          label={label}
          required={required}
          disabled={disabled}
          labelClassName={labelClassName}
        />
      ) : null}

      <Controller
        control={control}
        name={name}
        render={({ field }) => {
          const value = field.value;

          const items: FileOrPath[] = multiple
            ? Array.isArray(value)
              ? value.filter(
                  (v): v is FileOrPath =>
                    v instanceof File ||
                    (typeof v === "string" && v.trim() !== ""),
                )
              : value instanceof File ||
                  (typeof value === "string" && value.trim() !== "")
                ? [value]
                : []
            : value instanceof File ||
                (typeof value === "string" && value.trim() !== "")
              ? [value]
              : [];

          // HANDLE ON CHANGE
          const handleOnChange = (e: React.ChangeEvent<HTMLInputElement>) => {
            const selectedFiles = Array.from(e.target.files || []);
            e.target.value = "";
            if (selectedFiles.length === 0) return;

            if (multiple) {
              const combined = [...items, ...selectedFiles].slice(0, maxFiles);
              field.onChange(combined);
            } else {
              field.onChange(selectedFiles[0] || null);
            }
          };

          // HANDLE ON DROP
          const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
            e.preventDefault();
            e.stopPropagation();
            setDragOver(false);
            if (disabled) return;

            const droppedFiles = Array.from(e.dataTransfer.files || []);
            if (droppedFiles.length === 0) return;

            if (multiple) {
              const combined = [...items, ...droppedFiles].slice(0, maxFiles);
              field.onChange(combined);
            } else {
              field.onChange(droppedFiles[0] || null);
            }
          };

          // HANDLE FILE REMOVE
          const handleFileRemove = (index: number) => {
            if (multiple) {
              const next = items.filter((_, i) => i !== index);
              field.onChange(next);
            } else {
              field.onChange(null);
            }
          };

          const hasFiles = items.length > 0;
          const canAddMore = multiple && items.length < maxFiles && !disabled;

          return (
            <div
              className={`border rounded-lg ${
                errorMessage ? "border-error" : "border-primary-content"
              }`}
            >
              {/* MAIN CONTENT */}
              <div
                onDrop={handleDrop}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                className={`${
                  dragOver ? "opacity-70 bg-primary/10" : "opacity-100"
                } flex flex-col items-center justify-center border-2 border-dashed border-gray-500 rounded-lg py-8 px-5 m-5 transition-all duration-200`}
              >
                {/* FILE INPUT */}
                <input
                  onChange={handleOnChange}
                  id={`file-input-${name}`}
                  className="hidden"
                  type="file"
                  accept={accept}
                  multiple={multiple}
                  disabled={disabled}
                />

                {!hasFiles ? (
                  /* EMPTY STATE */
                  <>
                    <IoCloudUploadSharp className="text-3xl text-gray-600 mb-2" />
                    <span className="text-sm md:text-md font-semibold text-center text-gray-600 mb-1">
                      {multiple
                        ? "Choose files or drag & drop them here"
                        : "Choose a file or drag & drop it here"}
                    </span>
                    <span className="text-xs font-light text-center text-gray-600 mb-4">
                      {`Allowed ${accept} files${
                        multiple ? ` (up to ${maxFiles} files)` : ""
                      }`}
                    </span>
                    <label
                      htmlFor={`file-input-${name}`}
                      className="border mt-2 px-4 py-2 rounded-md border-gray-500 text-gray-600 cursor-pointer hover:bg-gray-50 transition-colors"
                    >
                      {multiple ? "Browse Files" : "Browse File"}
                    </label>
                  </>
                ) : (
                  /* FILE DISPLAY */
                  <div className="flex flex-col items-center gap-3 w-full">
                    <div className="flex flex-wrap items-center justify-center gap-4">
                      {items.map((item, index) => (
                        <FilePreviewCard
                          key={
                            item instanceof File
                              ? `${item.name}-${item.size}-${index}`
                              : `${item}-${index}`
                          }
                          item={item}
                          onRemove={() => handleFileRemove(index)}
                          disabled={disabled}
                        />
                      ))}
                    </div>

                    {!multiple && !disabled && (
                      <label
                        htmlFor={`file-input-${name}`}
                        className="text-xs text-primary cursor-pointer hover:underline"
                      >
                        Change File
                      </label>
                    )}

                    {canAddMore && (
                      <label
                        htmlFor={`file-input-${name}`}
                        className="text-xs text-primary cursor-pointer hover:underline"
                      >
                        {`Add More Files (${items.length}/${maxFiles})`}
                      </label>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        }}
      />
      {/* ERROR MESSAGE */}
      <small className="text-error font-medium">{errorMessage}</small>
    </div>
  );
}
