import { useEffect } from "react";

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title}: JobVector` : "JobVector";
  }, [title]);
}
