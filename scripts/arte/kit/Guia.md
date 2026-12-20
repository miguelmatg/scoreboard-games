# El Impostor · guía de montaje

Abre El-Impostor.svg para ver la rueda y catalogo para comparar las opciones. Los 14 pares de ejemplos comparten número de archivo. Todos los dibujos son SVG autónomos. Anton se usa en los números y titulares, y Barlow Bold en las etiquetas. Las letras son trazados.

## Claves y color

opciones.json conserva las claves y los nombres visibles. Cada SVG de piezas contiene un grupo con la ruta como identificador, con guiones en lugar de barras y sin extensión. Los archivos transparentes de ninguna, nada y calvo son intencionados.

Sustituye simultáneamente los cinco valores de coloresDeOrigen en los atributos fill y stroke antes de componer. La piel cambia en pareja. Pelo y barba comparten tinta. Conserva las opacidades. Las cejas permanecen oscuras para mantener el gesto. La ceja derecha del personaje queda a la izquierda de la pantalla.

| Cara | Ancho × alto sin orejas |
| --- | --- |
| Redonda (redonda) | 94 × 94 |
| Ovalada (ovalada) | 88 × 100 |
| Cuadrada (cuadrada) | 92 × 98 |
| Alargada (alargada) | 82 × 110 |
| Corazón (corazon) | 90 × 100 |
| Ancha (ancha) | 102 × 92 |

Las orejas sobresalen unas 11 unidades por lado. Centro de referencia en (100, 95). La variante por cara ya incluye el ajuste. Evita escalarla de nuevo.

## Capas de piezas, del fondo al frente

Usa los grupos interiores, conservando el sistema de coordenadas. Las palabras entre llaves representan claves. Si hay varios avatares en el mismo SVG, añade un prefijo distinto a cada id y a sus referencias url(#…). Recorta al viewBox final.

1. En cuerpo entero (200 × 470), coloca pantalon/{cuerpo}, zapatos/{cuerpo}, torso/{cuerpo}, ropa/{cuerpo}/{prenda} y brazos/{cuerpo}/{prenda}.
2. Coloca pelo/{cara}/{pelo}/detras desplazado 25 unidades hacia abajo. Para gorra o gorro usa cubierto en lugar de detras y omite delante. Así el moño y el tupé no atraviesan la prenda.
3. Añade cuello/{cuerpo} sin desplazamiento.
4. Desplaza 25 unidades hacia abajo el bloque siguiente, en este orden. Usa orejas/{cara}, cara/{cara}, base/mejillas, ojos/{ojos}, cejas/{ojos}, base/nariz, barba/{cara}/{barba}, boca/{boca}, pelo/{cara}/{pelo}/delante y extras/{cara}/{extras}.
5. Añade placa y manos/{cuerpo} sin desplazamiento. Para personalizar la placa, usa placa-vacia y cuatro grupos de digitos/{0–9} desplazados horizontalmente −21, −7, +7 y +21. La placa de muestra lleva 0427.
6. Inserta todo el conjunto en el grupo interior vacío de altura/{altura}. Baja usa 0,90, Media 1,00 y Alta 1,05. El ancla (100, 452) mantiene las suelas en el suelo. La placa ocupa x 50–150 e y 226–288 en Media. Escala con el personaje.

En busto (200 × 200), empieza por el pelo posterior sin desplazar. Añade torso, ropa, brazos y cuello desplazados 25 unidades hacia arriba. Termina con el bloque del paso 4 sin desplazar. No apliques altura.

## Escena

Las paredes miden 1000 × 470. Para reproducir las ruedas usa cuatro cuerpos en x 100, 300, 500 y 700, con y 0. Las marcas son escenográficas. De noche las rayas se aclaran a #697077 para contrastar con #1d2023. El sello mide 300 × 90 y tiene fondo transparente.
