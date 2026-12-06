import type { Dict } from "../core";

/** Strings in the sign-in form (a client component). */
export const authClient: Dict = {
  "Email": "邮箱",
  "We email you a 6-digit code. No password to remember.": "我们会给你发一个 6 位验证码，不用记密码。",
  "Sending the code": "正在发送验证码",
  "Email me a code": "给我发验证码",
  "We sent a code to {email}.": "验证码已发送至 {email}。",
  "6-digit code": "6 位验证码",
  "Development mode with no email provider: your code is {code}": "开发模式，未配置邮件服务。你的验证码是 {code}",
  "Checking": "正在验证",
  // Same text as the shared server key in common.ts; repeated here because common.ts is not shipped to the browser.
  "Sign in": "登录",
  "Use a different email": "换一个邮箱",
  "Send again in {n}s": "{n} 秒后可重新发送",
  "Send a new code": "重新发送验证码",
  // errors returned by the sign-in action (lib/auth.ts, app/login/actions.ts), translated where they are shown
  "Enter an email address like you@company.co.nz.": "请输入邮箱地址，例如 you@company.co.nz。",
  "Too many codes in the last hour. Try again later.": "过去一小时内发送的验证码太多，请稍后再试。",
  "We could not send the email just now. Try again in a minute.": "邮件暂时发送失败，请一分钟后再试。",
  "Enter the 6-digit code from the email.": "请输入邮件中的 6 位验证码。",
  "That code has expired. Send a new one.": "验证码已过期，请重新发送。",
  "Too many attempts. Send a new code.": "尝试次数过多，请重新发送验证码。",
  "That code does not match. Check the latest email and try again.": "验证码不正确，请查看最新一封邮件后重试。",
};
