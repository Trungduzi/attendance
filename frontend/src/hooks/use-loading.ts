import { useCallback } from "react";

import LoaderService from "@/services/loader-service";

const useLoading = () => {
  const wrapper = async <T>(fn: () => Promise<T>): Promise<T> => {
    try {
      LoaderService.show();
      return await fn();
    } finally {
      LoaderService.hide();
    }
  };

  return useCallback(wrapper, []);
};

export default useLoading;
