import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface WifiQrCodeProps {
  ssid: string;
  password: string;
  hidden: boolean;
  size?: number;
}

function escapeWifiField(val: string): string {
  return val.replace(/([\\;,:"])/g, '\\$1');
}

export function WifiQrCode({ ssid, password, hidden, size = 164 }: WifiQrCodeProps) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    const payload = `WIFI:T:WPA;S:${escapeWifiField(ssid)};P:${escapeWifiField(password)};H:${
      hidden ? 'true' : 'false'
    };;`;

    QRCode.toDataURL(payload, {
      width: size * 2,
      margin: 2,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) {
          setDataUrl(url);
          setError(false);
        }
      })
      .catch(() => {
        if (active) setError(true);
      });

    return () => {
      active = false;
    };
  }, [ssid, password, hidden, size]);

  if (error) {
    return (
      <div
        className="flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800"
        style={{ width: size, height: size }}
      >
        QR unavailable
      </div>
    );
  }

  return (
    <div className="inline-flex rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-700">
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={`Wi-Fi QR Code for ${ssid}`}
          width={size}
          height={size}
          className="block rounded"
          referrerPolicy="no-referrer"
        />
      ) : (
        <div
          className="animate-pulse rounded bg-slate-100"
          style={{ width: size, height: size }}
        />
      )}
    </div>
  );
}
