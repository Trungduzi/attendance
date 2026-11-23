import { useCallback } from "react";

import LoaderService from "@/services/loader-service";

const useLoading = () => {
  return useCallback(async <T>(fn: () => Promise<T>): Promise<T> => {
    try {
      LoaderService.show();
      return await fn();
    } finally {
      LoaderService.hide();
    }
  }, []);
};

export default useLoading;
