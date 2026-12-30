# Preguntados Educativo · v2.0 beta
Juego educativo del Profesor Carlos Simancas. Código abierto, GNU GPL v3.0 o posterior; sin anuncios. Funciona desde GitHub Pages en computador, tableta y teléfono.

## Modos
- **Local:** conserva el banco, cinco preguntas por ronda, puntuación acumulada, zona segura y poderes; usa el almacenamiento del dispositivo. No se transmite el historial local.
- **Por salón:** el docente crea una sala y comparte su código con estudiantes. Cada participante usa un apodo (no nombre completo) y puede guardar su código privado de jugador para recuperar su sesión desde otro dispositivo.
- **Ranking general:** participación voluntaria con apodo independiente; no se mezclan automáticamente resultados de los salones.
- **Docente:** acceso con clave privada; crea y cierra salas, consulta los resultados. Los códigos de salón solo se muestran al crearlos. No compartir la clave de docente con alumnos.

En línea se calculan los puntos en el servidor (5 por acierto, 2 de descuento desde la tercera pregunta, piso cero), se mezclan preguntas/opciones y se guardan respuestas parciales. Los poderes se conservan en local para no alterar competitivamente la clasificación compartida. La clasificación es formativa: el banco es abierto.

## Banco
356 preguntas: Lengua Castellana 20, Ciencias Naturales 35, Ciencias Sociales 20, Matemáticas 35, Tecnología 146, Entretenimiento 20, Cultura General 80. Contenido de dificultad variada, con proyectos del autor. Referencias en fuentes-extras-tech.md. Agrega preguntas en preguntas.js y genera seed.sql desde backend/; usa una inserción aditiva si solo añades preguntas.

## Desarrollo
Sin dependencias para el sitio. Abre index.html mediante un servidor HTTP estático. node --test tests/game.test.cjs valida 9 regresiones. Backend opcional Supabase: sigue backend/README.md; SQL privado, funciones Edge y claves publicables. Nunca publiques la clave docente, tokens privados ni credenciales de service_role. El panel docente utiliza backend/admin.sql y la función preguntados-docente.

## Licencia
Copyright (C) 2026–2027 Profesor Carlos Simancas. GNU GPL versión 3 o (a tu elección) cualquier versión posterior. Véase LICENSE. La versión inicial se conserva en la rama respaldo-v1.
