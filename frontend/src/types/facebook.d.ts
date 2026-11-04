export {};

declare global {

  interface Window {

    FB: {
      init: (options: {
        appId: string;
        autoLogAppEvents: boolean;
        xfbml: boolean;
        version: string;
      }) => void;

      login: (
        callback: (response: {
          authResponse?: {
            code?: string;
            accessToken?: string;
          };
          status?: string;
        }) => void,
        options: Record<string, any>
      ) => void;
    };

    fbAsyncInit?: () => void;
  }
}