# Changelog

## 0.1.0

- Versión inicial: `sessions.create`, `sessions.get`, `sessions.events`, `users.status` y `levelUp.createLink`.
- `users.status` requiere `user_id` (UUID de la cuenta de Keycloak), además del documento.
- `sessions.create` exige en los tipos los campos obligatorios de cada operación.
- `IdentitySession` incluye `external_user_id` y `user.external_id`.
- Los errores conservan el mensaje que devuelve la API.
- Un timeout o un corte mientras se lee la respuesta, o un cuerpo que no es JSON, lanzan errores del SDK.
- `context` acepta un objeto, un string o `null`, con un máximo de 4096 bytes como JSON. Se recupera con `sessions.get` y no llega al navegador del usuario.
- `DocumentType` solo admite `CUIL`.
