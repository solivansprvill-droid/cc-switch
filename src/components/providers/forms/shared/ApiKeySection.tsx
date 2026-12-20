import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import ApiKeyInput from "../ApiKeyInput";
import { settingsApi } from "@/lib/api";
import type { ProviderCategory } from "@/types";
import { ShopLinks } from "@/components/ShopLinks";

interface ApiKeySectionProps {
  id?: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  category?: ProviderCategory;
  shouldShowLink: boolean;
  websiteUrl: string;
  placeholder?: {
    official: string;
    thirdParty: string;
  };
  disabled?: boolean;
  /** 输入框下方的红字 */
  error?: string;
  /** 保存时会校验 Key 非空的表单才传；官方 / 云厂商 / 禁用时不标星 */
  required?: boolean;
  isPartner?: boolean;
  partnerPromotionKey?: string;
  /** 输入框下方的说明 */
  hint?: ReactNode;
}

export function ApiKeySection({
  id,
  label,
  value,
  onChange,
  category,
  shouldShowLink,
  websiteUrl,
  placeholder,
  disabled,
  required = false,
  hint,
  error,
}: ApiKeySectionProps) {
  const { t } = useTranslation();

  const defaultPlaceholder = {
    official: t("providerForm.officialNoApiKey", {
      defaultValue: "官方供应商无需 API Key",
    }),
    thirdParty: t("providerForm.apiKeyAutoFill", {
      defaultValue: "输入 API Key，将自动填充到配置",
    }),
  };

  const finalPlaceholder = placeholder || defaultPlaceholder;
  const isDisabled = disabled ?? category === "official";
  const isRequired =
    required &&
    !isDisabled &&
    category !== "official" &&
    category !== "cloud_provider";

  const showShops = shouldShowLink && !isDisabled && category !== "official";
  // 中转站的首页并不是密钥管理页。保留用户配置中的网址和单独的控制台入口。
  const isRelayHome =
    (category === "third_party" || category === "aggregator") &&
    /^https?:\/\/(?!dashboard\.|console\.|portal\.|cloud\.|app\.)[^/?#]+\/?$/i.test(
      websiteUrl,
    );
  const showLink = shouldShowLink && Boolean(websiteUrl) && !isRelayHome;

  return (
    <ApiKeyInput
      id={id}
      label={label}
      value={value}
      onChange={onChange}
      placeholder={
        category === "official"
          ? finalPlaceholder.official
          : finalPlaceholder.thirdParty
      }
      disabled={isDisabled}
      required={isRequired}
      labelAside={
        showLink ? (
          <a
            href={websiteUrl}
            rel="noopener noreferrer"
            onClick={(event) => {
              event.preventDefault();
              void settingsApi.openExternal(websiteUrl).catch(() => undefined);
            }}
            onAuxClick={(event) => event.preventDefault()}
            className="text-caption text-blue-400 dark:text-blue-500 hover:text-blue-500 dark:hover:text-blue-400 transition-colors"
          >
            {t("providerForm.getApiKey", { defaultValue: "获取 API Key" })} ↗
          </a>
        ) : null
      }
      hint={
        showShops ? (
          <>
            {hint && <span className="mb-1 block">{hint}</span>}
            <ShopLinks />
          </>
        ) : (
          hint
        )
      }
      error={error}
    />
  );
}
