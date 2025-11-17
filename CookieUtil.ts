/**
 * Cookie 操作工具（仅用于非 HttpOnly Cookie，如 CSRF Token、辅助标识）
 * HttpOnly Cookie（如 refreshToken）需后端通过 Set-Cookie 头设置
 */
import Cookies from "js-cookie";

export const CookieUtil = {
  /**
   * 设置 Cookie
   * @param key 键名
   * @param value 值（自动编码）
   * @param expires 过期时间（单位：秒）
   * @param sameSite SameSite 策略（适配跨域场景）
   * @param httpOnly 是否禁止JavaScript读取（默认true，核心XSS防护，权限凭证建议保持true）
   * @param domain Cookie生效域名（如".xxx.com"表示所有子域名共享，默认不设置则仅当前域名生效）
   */
  setCookie(
    key: string,
    value: string,
    expires: number,
    sameSite: "Strict" | "Lax" | "None" = "Lax",
    httpOnly: boolean = false,
    domain?: string
  ): boolean {
    try {
      if (!key.trim()) throw new Error("Cookie key 不能为空");
      if (value === undefined || value === null)
        throw new Error("Cookie value 不能为空");

      const cookieExpires = expires > 0 ? expires / (24 * 60 * 60) : undefined;

      const options: Cookies.CookieAttributes = {
        expires: cookieExpires,
        path: "/",
        sameSite,
        secure:
          sameSite === "None" ? true : import.meta.env.MODE === "production",
        httpOnly,
        domain,
      };
      const encodeValue = encodeURIComponent(value);

      Cookies.set(key, encodeValue, options);
      return true; // 设置成功
    } catch (error) {
      console.error(`setCookie: 设置失败，key=${key}`, error);
      return false; // 设置失败
    }
  },

  /**
   * 读取Cookie（配套setCookie使用，生产级严谨版）
   * @param key Cookie键名（非空字符串）
   * @returns 解码后的Cookie值（存在则返回string，不存在返回undefined；非法编码返回undefined并打印警告）
   */
  getCookie(key: string): string | undefined {
    if (key.trim() === "" || !key) {
      console.warn("getCookie: 无效Cookie Key");
      return undefined;
    }
    const rawValue = Cookies.get(key);
    if (rawValue === undefined || rawValue === null) {
      return undefined;
    }

    try {
      return decodeURIComponent(rawValue);
    } catch (error) {
      console.warn(
        `getCookie: Cookie值解码失败，key=${key}，rawValue=${rawValue}`,
        error
      );
      return undefined;
    }
  },

  /**
   * 删除Cookie（配套setCookie使用，生产级兼容版）
   * @param key Cookie键名（非空字符串）
   * @param domain 与setCookie对应的生效域名（设置时传了domain，删除时必须传相同值）
   * @returns boolean：true=删除成功（或Cookie不存在），false=删除失败（无效key）
   */
  removeCookie(key: string, domain?: string): boolean {
    if (!key.trim()) {
      console.warn("removeCookie: 无效key值");
      return false;
    }

    const options: Cookies.CookieAttributes = {
      path: "/",
      domain,
    };

    try {
      Cookies.remove(key, options);
      return true;
    } catch (error) {
      console.warn(`removeCookie: 删除Cookie失败, key=${key}`, error);
      return false;
    }
  },

  /**
   * 兜底清除所有非 HttpOnly Cookie（登出场景专用）
   * 注意：仅能清除非 HttpOnly 的 Cookie，HttpOnly Cookie 需靠服务器端设置过期/响应头清除
   * @param domain 与 setCookie 对应的生效域名（跨子域名场景必传，需和设置时一致）
   * @param ignoreKeys 无需清除的 Cookie 键名列表（如非敏感偏好 Cookie）
   * @returns 清除结果：{ success: string[], failed: string[] }
   */
  clearAllCookies(
    domain?: string,
    ignoreKeys: string[] = []
  ): { success: string[]; failed: string[] } {
    const success: string[] = [];
    const failed: string[] = [];
    const allCookieKeys = Object.keys(Cookies.get() || {});
    try {
      if (allCookieKeys.length === 0) {
        console.log("clearAllCookies: 无需要清除的非 HttpOnly Cookie");
        return { success, failed };
      }

      allCookieKeys.forEach((key) => {
        if (ignoreKeys.includes(key)) {
          console.log(`clearAllCookies: 忽略 Cookie，key=${key}`);
          return;
        }

        try {
          const isRemoved = this.removeCookie(key, domain);
          if (isRemoved) {
            success.push(key);
          } else {
            failed.push(key);
          }
        } catch (error) {
          // 捕获单个 Cookie 删除失败的异常，不影响其他 Cookie
          console.warn(`clearAllCookies: 删除 Cookie 失败，key=${key}`, error);
          failed.push(key);
        }
      });

      return { success, failed };
    } catch (globalError) {
      console.error(
        "clearAllCookies: 兜底清除 Cookie 发生全局异常",
        globalError
      );
      return { success, failed: allCookieKeys || [] };
    }
  },
};
