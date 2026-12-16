; <?php exit; ?> DO NOT REMOVE THIS LINE
; Mounted read-only into the matomo container as config/common.config.ini.php.
; Matomo merges it under its own config/config.ini.php (written by the installer,
; lives in the matomodata volume), so these settings hold on every installation.
;
; Matomo is served at /matomo/ through the site's nginx (react/nginx.conf), which
; strips the prefix and passes it on as X-Forwarded-Uri. TLS ends at the host's
; reverse proxy.

[General]
; Prefix X-Forwarded-Uri (/matomo) to every URL Matomo generates. Without it,
; links and the redirect after login point to /index.php on the main site.
proxy_uri_header = 1

; Scheme, host and visitor IP as seen by the outer proxy, not the container network.
proxy_scheme_headers[] = HTTP_X_FORWARDED_PROTO
proxy_host_headers[] = HTTP_X_FORWARDED_HOST
proxy_client_headers[] = HTTP_X_FORWARDED_FOR
