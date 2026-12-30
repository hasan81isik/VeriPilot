import { AlertCircle, CheckCircle2, X } from "lucide-react";

export type FeedbackState = {
  type: "success" | "error";
  text: string;
} | null;

type FeedbackBannerProps = {
  feedback: FeedbackState;
  onClose?: () => void;
};

export default function FeedbackBanner({
  feedback,
  onClose,
}: FeedbackBannerProps) {
  if (!feedback?.text) return null;

  const isError = feedback.type === "error";

  return (
    <div
      className={`vp-feedback-banner ${isError ? "error" : "success"}`}
      role={isError ? "alert" : "status"}
    >
      <div className="vp-feedback-banner-content">
        {isError ? (
          <AlertCircle size={18} aria-hidden="true" />
        ) : (
          <CheckCircle2 size={18} aria-hidden="true" />
        )}
        <span>{feedback.text}</span>
      </div>
      {onClose && (
        <button
          type="button"
          className="vp-feedback-close"
          onClick={onClose}
          aria-label="Bildirimi kapat"
        >
          <X size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}