# AUXO OS — frontend

Web de AUXO OS: Next.js 16 (App Router) que actúa como BFF, la única puerta hacia el api. Las sesiones, los permisos y las reglas de negocio viven en el api (repo `auxo-os-backend`); aquí solo se valida la forma de los datos.

## Estructura

```
src/app/          páginas y acciones de servidor, por módulo
src/components/   componentes compartidos (ui/: sistema de diseño AUXO)
src/lib/          formatos, mensajes y lib/server/ (llamadas al api, sesión, validación; solo servidor)
src/proxy.ts      CSP por petición, sesión y redirecciones
design/auxo/      generador del sistema de diseño → src/styles/auxo.css
```

## Desarrollo local

Este repositorio se clona al lado del backend, que tiene el `docker-compose.yml` de toda la plataforma:

```bash
mkdir auxo-os && cd auxo-os
git clone git@github.com:<cuenta>/auxo-os-backend.git backend
git clone git@github.com:<cuenta>/auxo-os-frontend.git frontend
cd backend && ./scripts/dev-setup.sh && docker compose up -d --build
```

La web queda en `http://localhost:3000` (o en `AUXO_WEB_PORT`). Node.js no es necesario en el equipo: la imagen compila y verifica los tipos. Para correr lint y tipos sin Node instalado:

```bash
docker run --rm -v "$PWD":/app -w /app node:22-alpine sh -c "npm ci --ignore-scripts && npm run typecheck && npm run lint"
```

## Variables de entorno del servidor

- `AUXO_TRUSTED_PROXY_HOPS` (opcional, por defecto `1`, rango 1-10): cantidad de proxies de confianza delante de la web. La IP de auditoría que se envía al api es la entrada N-ésima desde la derecha de `X-Forwarded-For` (las de la izquierda las controla el cliente); si no es una IP válida, no se envía ninguna.

## Sistema de diseño

Los colores, tipografía y tokens salen de una sola fuente: `python3 design/auxo/generate.py` (desde la raíz de este repo) regenera `src/styles/auxo.css` y la especificación `design/auxo/auxo-brand-spec.json`. No edite a mano los archivos generados. Documentación: `docs/07-sistema-diseno.md` en el repo del backend.
