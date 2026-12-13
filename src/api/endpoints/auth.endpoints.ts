import axiosInstance from "@/utils/AxiosInstance";
import { cleanRefCode, getSalesRef } from "@/utils/salesRef";

export const authAPI = {
  login: async (params?: any): Promise<any> => {
    console.log("LOGIN PARAMS: ", params);
    const { data } = await axiosInstance.post<any>("/auth/login", {
      phone: params?.phone,
    });

    console.log("LOGIN DATA: ", data);

    return data;
  },

  register: async (params?: any): Promise<any> => {
    const { data } = await axiosInstance.post<any>("/auth/register", {
      phone: params?.phone,
      name: params?.name,
      email: params?.email,
      password: params?.password,
      // Sales team invite link (`?ref=`), credited by the server.
      ref: getSalesRef(),
    });
    return data;
  },

  verify: async (params?: any): Promise<any> => {
    const { data } = await axiosInstance.post<any>("/auth/verify", {
      phone: params?.phone,
      code: parseInt(params?.code),
      // Credits an account with no store yet to the inviting sales member.
      ref: getSalesRef(),
      // A partner code typed in the sign-up form wins over the link's.
      refCode: cleanRefCode(params?.refCode),
    });
    return data;
  },

  sendOtp: async (params?: any): Promise<any> => {
    const phone = params?.phone;
    if (!phone || String(phone).trim() === "") {
      throw new Error("رقم الهاتف مطلوب لإرسال رمز التحقق");
    }
    // Public endpoint — works without JWT (same as login OTP send).
    const { data } = await axiosInstance.post<any>("/auth/login", {
      phone,
    });
    return data;
  },

  me: async (): Promise<any> => {
    const { data } = await axiosInstance.get<any>("/auth/me");
    return data;
  },

  refresh: async (refreshToken?: string): Promise<any> => {
    const body = refreshToken
      ? { refreshToken }
      : {
          refreshToken:
            localStorage.getItem("refreshToken") ||
            undefined,
        };
    const { data } = await axiosInstance.post<any>("/auth/refresh", body);
    return data;
  },

  logout: async (): Promise<any> => {
    const { data } = await axiosInstance.post<any>("/auth/logout");
    return data;
  },

  validateUser: async (params?: { store: string; token?: string }): Promise<any> => {
    const { data } = await axiosInstance.post<any>(
      "/store-user-auth/validate-user",
      {
        store: params?.store,
      },
      params?.token
        ? {
            headers: {
              Authorization: `Bearer ${params.token}`,
            },
          }
        : undefined,
    );
    return data;
  },

  validateToStorefront: async (params?: { store: string }): Promise<any> => {
    const { data } = await axiosInstance.post<any>(
      "/store-user-auth/validate-to-storefront",
      {
        store: params?.store,
      },
    );
    return data;
  },
};
