/**
 * PREGUNTADOS EDUCATIVO - Banco de Preguntas
 * Autor: Profesor Carlos Simancas
 * Licencia: GNU General Public License v3.0
 * 
 * Estructura: Objeto con categorías, cada una con un array de preguntas.
 * Cada pregunta contiene: texto, 4 opciones y el índice (0-3) de la respuesta correcta.
 * 
 * Para agregar más preguntas, simplemente añade objetos al array de la categoría deseada.
 */

const BANCO_PREGUNTAS = {
    lengua: {
        nombre: "Lengua Castellana",
        icono: "📖",
        color: "cat-lengua",
        preguntas: [
            {
                pregunta: "¿Qué figura literaria consiste en dar cualidades humanas a objetos o animales?",
                opciones: ["Metáfora", "Personificación", "Hipérbole", "Símil"],
                correcta: 1
            },
            {
                pregunta: "¿Cuál es el antónimo de la palabra 'feliz'?",
                opciones: ["Alegre", "Contento", "Triste", "Eufórico"],
                correcta: 2
            },
            {
                pregunta: "¿Qué tipo de palabra es 'rápidamente'?",
                opciones: ["Adjetivo", "Sustantivo", "Adverbio", "Pronombre"],
                correcta: 2
            },
            {
                pregunta: "¿Quién escribió 'Don Quijote de la Mancha'?",
                opciones: ["Federico García Lorca", "Miguel de Cervantes", "Gabriel García Márquez", "Pablo Neruda"],
                correcta: 1
            },
            {
                pregunta: "¿Cuál es la sílaba tónica en la palabra 'MÉDICO'?",
                opciones: ["Me", "Di", "Co", "No tiene"],
                correcta: 1
            },
            {
                pregunta: "Elige la oración que está en pasado perfecto simple:",
                opciones: ["Yo canto todos los días", "Yo cantaré mañana", "Yo canté ayer", "Yo estaba cantando"],
                correcta: 2
            },
            {
                pregunta: "¿Qué es un sinónimo de 'grande'?",
                opciones: ["Pequeño", "Enorme", "Diminuto", "Minúsculo"],
                correcta: 1
            },
            {
                pregunta: "¿Cuántas vocales tiene la palabra 'murciélago'?",
                opciones: ["4", "5", "6", "7"],
                correcta: 1
            },
            {
                pregunta: "¿Qué signo de puntuación se usa para indicar una pausa mayor que la coma?",
                opciones: ["Dos puntos", "Punto y coma", "Punto final", "Comillas"],
                correcta: 1
            },
            {
                pregunta: "¿Cuál es el género literario que narra hechos reales?",
                opciones: ["Poesía", "Teatro", "Narrativo", "Ensayo"],
                correcta: 3
            },
            {
                pregunta: "La palabra 'paraguas' es un ejemplo de:",
                opciones: ["Palabra compuesta", "Palabra simple", "Palabra derivada", "Palabra esdrújula"],
                correcta: 0
            },
            {
                pregunta: "¿Qué elemento gramatical indica la acción en una oración?",
                opciones: ["El sustantivo", "El adjetivo", "El verbo", "El artículo"],
                correcta: 2
            },
            {
                pregunta: "¿Cuál es el plural de 'crisis'?",
                opciones: ["Crisises", "Crisis", "Crisises", "Crisisos"],
                correcta: 1
            },
            {
                pregunta: "¿Qué poeta español perteneció a la Generación del 27?",
                opciones: ["Antonio Machado", "Federico García Lorca", "Gustavo Adolfo Bécquer", "Jorge Manrique"],
                correcta: 1
            },
            {
                pregunta: "En la oración 'El perro de María ladra', ¿cuál es el sujeto?",
                opciones: ["María", "El perro de María", "Ladra", "El perro"],
                correcta: 1
            },
            {
                pregunta: "¿Qué es una onomatopeya?",
                opciones: ["Una comparación", "Una palabra que imita un sonido", "Una exageración", "Una pregunta retórica"],
                correcta: 1
            },
            {
                pregunta: "¿Cuál es el significado de 'ortografía'?",
                opciones: ["Arte de hablar", "Conjunto de reglas para escribir correctamente", "Estudio de la literatura", "Arte de la poesía"],
                correcta: 1
            },
            {
                pregunta: "¿Qué tipo de texto tiene como finalidad persuadir al lector?",
                opciones: ["Narrativo", "Descriptivo", "Argumentativo", "Instructivo"],
                correcta: 2
            },
            {
                pregunta: "¿Cuál es la función del lenguaje que se centra en el receptor?",
                opciones: ["Referencial", "Apelativa", "Poética", "Fática"],
                correcta: 1
            },
            {
                pregunta: "La palabra 'esdrújula' lleva el acento en:",
                opciones: ["La última sílaba", "La penúltima sílaba", "La antepenúltima sílaba", "No lleva tilde"],
                correcta: 2
            }
        ]
    },

    naturales: {
        nombre: "Ciencias Naturales",
        icono: "🌿",
        color: "cat-naturales",
        preguntas: [
            {
                pregunta: "¿Cuál es la función principal de las raíces en las plantas?",
                opciones: ["Hacer la fotosíntesis", "Absorber agua y nutrientes", "Producir flores", "Sostener las hojas"],
                correcta: 1
            },
            {
                pregunta: "¿Qué órgano del cuerpo humano bombea la sangre?",
                opciones: ["Pulmón", "Cerebro", "Corazón", "Hígado"],
                correcta: 2
            },
            {
                pregunta: "¿Cuál es el proceso por el cual las plantas elaboran su alimento?",
                opciones: ["Respiración", "Fotosíntesis", "Digestión", "Fermentación"],
                correcta: 1
            },
            {
                pregunta: "¿Qué tipo de animal es una ballena?",
                opciones: ["Pez", "Mamífero", "Reptil", "Anfibio"],
                correcta: 1
            },
            {
                pregunta: "¿Cuál es el planeta más cercano al Sol?",
                opciones: ["Venus", "Tierra", "Mercurio", "Marte"],
                correcta: 2
            },
            {
                pregunta: "¿Qué gas necesitan las plantas para realizar la fotosíntesis?",
                opciones: ["Oxígeno", "Nitrógeno", "Dióxido de carbono", "Hidrógeno"],
                correcta: 2
            },
            {
                pregunta: "¿Cuántos huesos tiene el cuerpo humano adulto aproximadamente?",
                opciones: ["106", "206", "306", "156"],
                correcta: 1
            },
            {
                pregunta: "¿Qué parte de la célula contiene el material genético?",
                opciones: ["Citoplasma", "Membrana", "Núcleo", "Mitocondria"],
                correcta: 2
            },
            {
                pregunta: "¿Cuál es el estado del agua a 100°C a nivel del mar?",
                opciones: ["Sólido", "Líquido", "Gaseoso", "Plasma"],
                correcta: 2
            },
            {
                pregunta: "¿Qué animal es conocido como el 'rey de la selva'?",
                opciones: ["Elefante", "Tigre", "León", "Jaguar"],
                correcta: 2
            },
            {
                pregunta: "¿Qué sistema del cuerpo humano nos permite respirar?",
                opciones: ["Circulatorio", "Digestivo", "Respiratorio", "Nervioso"],
                correcta: 2
            },
            {
                pregunta: "¿Cuál es la capa más externa de la Tierra?",
                opciones: ["Núcleo", "Manto", "Corteza", "Astenosfera"],
                correcta: 2
            },
            {
                pregunta: "¿Qué tipo de sangre es considerada donante universal?",
                opciones: ["A+", "B+", "AB+", "O-"],
                correcta: 3
            },
            {
                pregunta: "¿Qué fenómeno natural se produce por la fricción de placas tectónicas?",
                opciones: ["Huracán", "Terremoto", "Eclipse", "Maremoto"],
                correcta: 1
            },
            {
                pregunta: "¿Cuál es el hueso más largo del cuerpo humano?",
                opciones: ["Húmero", "Fémur", "Tibia", "Radio"],
                correcta: 1
            },
            {
                pregunta: "¿Qué científico propuso la teoría de la evolución por selección natural?",
                opciones: ["Isaac Newton", "Albert Einstein", "Charles Darwin", "Galileo Galilei"],
                correcta: 2
            },
            {
                pregunta: "¿Qué tipo de nutrición realizan los hongos?",
                opciones: ["Autótrofa", "Heterótrofa por ingestión", "Heterótrofa por absorción", "Fotosíntesis"],
                correcta: 2
            },
            {
                pregunta: "¿Cuál es el satélite natural de la Tierra?",
                opciones: ["Marte", "Luna", "Sol", "Venus"],
                correcta: 1
            },
            {
                pregunta: "¿Qué vitamina se sintetiza en la piel con la exposición solar?",
                opciones: ["Vitamina A", "Vitamina C", "Vitamina D", "Vitamina E"],
                correcta: 2
            },
            {
                pregunta: "¿Qué parte del ojo controla la cantidad de luz que entra?",
                opciones: ["Córnea", "Iris", "Retina", "Cristalino"],
                correcta: 1
            }
        ]
    },

    sociales: {
        nombre: "Ciencias Sociales",
        icono: "🌍",
        color: "cat-sociales",
        preguntas: [
            {
                pregunta: "¿Quién fue el líder de la independencia de Colombia?",
                opciones: ["José de San Martín", "Simón Bolívar", "Miguel Hidalgo", "Francisco de Miranda"],
                correcta: 1
            },
            {
                pregunta: "¿En qué continente se encuentra Egipto?",
                opciones: ["Asia", "Europa", "África", "Oceanía"],
                correcta: 2
            },
            {
                pregunta: "¿Cuál fue la capital del Imperio Inca?",
                opciones: ["Lima", "Quito", "Cuzco", "Machu Picchu"],
                correcta: 2
            },
            {
                pregunta: "¿En qué año llegó Cristóbal Colón a América?",
                opciones: ["1490", "1492", "1500", "1488"],
                correcta: 1
            },
            {
                pregunta: "¿Qué océano separa América de Europa?",
                opciones: ["Pacífico", "Índico", "Atlántico", "Ártico"],
                correcta: 2
            },
            {
                pregunta: "¿Quién pintó la Mona Lisa?",
                opciones: ["Miguel Ángel", "Leonardo da Vinci", "Rafael", "Donatello"],
                correcta: 1
            },
            {
                pregunta: "¿Cuál es la capital de Francia?",
                opciones: ["Londres", "Berlín", "París", "Madrid"],
                correcta: 2
            },
            {
                pregunta: "¿Qué guerra mundial ocurrió entre 1939 y 1945?",
                opciones: ["Primera Guerra Mundial", "Segunda Guerra Mundial", "Guerra Fría", "Guerra de Vietnam"],
                correcta: 1
            },
            {
                pregunta: "¿Quién fue el primer presidente de los Estados Unidos?",
                opciones: ["Abraham Lincoln", "Thomas Jefferson", "George Washington", "John Adams"],
                correcta: 2
            },
            {
                pregunta: "¿Cuál es el río más largo del mundo?",
                opciones: ["Nilo", "Amazonas", "Misisipi", "Yangtsé"],
                correcta: 1
            },
            {
                pregunta: "¿Qué civilización construyó las pirámides de Giza?",
                opciones: ["Romana", "Griega", "Egipcia", "Maya"],
                correcta: 2
            },
            {
                pregunta: "¿En qué país se encuentra la Torre Eiffel?",
                opciones: ["Italia", "España", "Francia", "Alemania"],
                correcta: 2
            },
            {
                pregunta: "¿Quién escribió la Declaración de Independencia de Colombia?",
                opciones: ["Simón Bolívar", "Francisco de Paula Santander", "Camilo Torres", "Antonio Nariño"],
                correcta: 3
            },
            {
                pregunta: "¿Cuál es el desierto más grande del mundo?",
                opciones: ["Sahara", "Gobi", "Kalahari", "Antártico"],
                correcta: 0
            },
            {
                pregunta: "¿Qué movimiento artístico caracterizó el siglo XV en Italia?",
                opciones: ["Barroco", "Renacimiento", "Romanticismo", "Impresionismo"],
                correcta: 1
            },
            {
                pregunta: "¿Cuál es la moneda oficial de Japón?",
                opciones: ["Won", "Yuan", "Yen", "Dólar"],
                correcta: 2
            },
            {
                pregunta: "¿Quién fue conocido como 'El Libertador'?",
                opciones: ["José Martí", "Simón Bolívar", "Ernesto Che Guevara", "Emiliano Zapata"],
                correcta: 1
            },
            {
                pregunta: "¿En qué país se originó la democracia moderna?",
                opciones: ["Roma", "Grecia", "Inglaterra", "Francia"],
                correcta: 1
            },
            {
                pregunta: "¿Cuál es la montaña más alta del mundo?",
                opciones: ["K2", "Monte Everest", "Kilimanjaro", "Aconcagua"],
                correcta: 1
            },
            {
                pregunta: "¿Qué tratado puso fin a la Primera Guerra Mundial en 1919?",
                opciones: ["Tratado de Versalles", "Tratado de París", "Tratado de Tordesillas", "Tratado de Utrecht"],
                correcta: 0
            }
        ]
    },

    matematicas: {
        nombre: "Matemáticas",
        icono: "🔢",
        color: "cat-matematicas",
        preguntas: [
            {
                pregunta: "¿Cuánto es 8 × 7?",
                opciones: ["54", "56", "48", "63"],
                correcta: 1
            },
            {
                pregunta: "¿Cuál es el valor de π (pi) aproximadamente?",
                opciones: ["2.14", "3.14", "4.14", "1.14"],
                correcta: 1
            },
            {
                pregunta: "¿Cuántos grados tiene un ángulo recto?",
                opciones: ["45°", "90°", "180°", "360°"],
                correcta: 1
            },
            {
                pregunta: "¿Cuál es el resultado de 15²?",
                opciones: ["225", "250", "200", "150"],
                correcta: 0
            },
            {
                pregunta: "Si un triángulo tiene dos lados iguales, ¿cómo se llama?",
                opciones: ["Escaleno", "Equilátero", "Isósceles", "Rectángulo"],
                correcta: 2
            },
            {
                pregunta: "¿Cuál es el mínimo común múltiplo (MCM) de 4 y 6?",
                opciones: ["12", "24", "6", "2"],
                correcta: 0
            },
            {
                pregunta: "¿Cuántos lados tiene un hexágono?",
                opciones: ["5", "6", "7", "8"],
                correcta: 1
            },
            {
                pregunta: "¿Qué fracción representa la mitad?",
                opciones: ["1/3", "1/4", "1/2", "2/3"],
                correcta: 2
            },
            {
                pregunta: "¿Cuál es el perímetro de un cuadrado de lado 5 cm?",
                opciones: ["10 cm", "15 cm", "20 cm", "25 cm"],
                correcta: 2
            },
            {
                pregunta: "¿Cuál es el valor de x en la ecuación 2x + 4 = 10?",
                opciones: ["2", "3", "4", "5"],
                correcta: 1
            },
            {
                pregunta: "¿Cuántos mililitros hay en un litro?",
                opciones: ["10", "100", "1000", "10000"],
                correcta: 2
            },
            {
                pregunta: "¿Cuál es el área de un rectángulo de base 8 y altura 5?",
                opciones: ["13", "26", "40", "45"],
                correcta: 2
            },
            {
                pregunta: "¿Qué número sigue en la serie: 2, 4, 8, 16, ...?",
                opciones: ["24", "30", "32", "36"],
                correcta: 2
            },
            {
                pregunta: "¿Cuál es el máximo común divisor (MCD) de 12 y 18?",
                opciones: ["2", "3", "6", "9"],
                correcta: 2
            },
            {
                pregunta: "¿Cuántos centímetros hay en un metro?",
                opciones: ["10", "100", "1000", "10000"],
                correcta: 1
            },
            {
                pregunta: "¿Cuál es la raíz cuadrada de 144?",
                opciones: ["10", "11", "12", "14"],
                correcta: 2
            },
            {
                pregunta: "Un ángulo de 180° se llama:",
                opciones: ["Agudo", "Recto", "Llano", "Completo"],
                correcta: 2
            },
            {
                pregunta: "¿Cuál es el 25% de 200?",
                opciones: ["25", "50", "75", "100"],
                correcta: 1
            },
            {
                pregunta: "¿Cuántos vértices tiene un cubo?",
                opciones: ["6", "8", "10", "12"],
                correcta: 1
            },
            {
                pregunta: "Si 3x = 27, ¿cuánto vale x?",
                opciones: ["6", "7", "8", "9"],
                correcta: 3
            }
        ]
    },

    tecnologia: {
        nombre: "Tecnología",
        icono: "💻",
        color: "cat-tecnologia",
        preguntas: [
            {
                pregunta: "¿Qué significa la sigla 'CPU' en informática?",
                opciones: ["Central Process Unit", "Computer Personal Unit", "Central Processing Unit", "Central Program Utility"],
                correcta: 2
            },
            {
                pregunta: "¿Cuál de estos es un sistema operativo?",
                opciones: ["Microsoft Word", "Windows", "Google Chrome", "Photoshop"],
                correcta: 1
            },
            {
                pregunta: "¿Qué lenguaje se usa principalmente para crear páginas web?",
                opciones: ["Python", "Java", "HTML", "C++"],
                correcta: 2
            },
            {
                pregunta: "¿Qué dispositivo se usa para apuntar y seleccionar en una computadora?",
                opciones: ["Teclado", "Monitor", "Mouse", "Impresora"],
                correcta: 2
            },
            {
                pregunta: "¿Qué significa 'WWW' en una dirección web?",
                opciones: ["World Wide Web", "Web World Wide", "Wide Web World", "World Web Wide"],
                correcta: 0
            },
            {
                pregunta: "¿Cuál es la unidad básica de información en computación?",
                opciones: ["Byte", "Bit", "Pixel", "Megabyte"],
                correcta: 1
            },
            {
                pregunta: "¿Qué tipo de memoria se borra al apagar la computadora?",
                opciones: ["Disco duro", "Memoria RAM", "Memoria ROM", "SSD"],
                correcta: 1
            },
            {
                pregunta: "¿Qué es un algoritmo?",
                opciones: ["Un virus informático", "Un conjunto de instrucciones ordenadas", "Un tipo de hardware", "Un lenguaje de programación"],
                correcta: 1
            },
            {
                pregunta: "¿Qué red social fue creada por Mark Zuckerberg?",
                opciones: ["Twitter", "Instagram", "Facebook", "LinkedIn"],
                correcta: 2
            },
            {
                pregunta: "¿Qué significa 'URL'?",
                opciones: ["Uniform Resource Locator", "Universal Resource Link", "User Resource Locator", "Uniform Reference Link"],
                correcta: 0
            },
            {
                pregunta: "¿Qué lenguaje de programación usa bloques visuales y es ideal para niños?",
                opciones: ["Java", "Scratch", "C#", "Ruby"],
                correcta: 1
            },
            {
                pregunta: "¿Qué componente se encarga de procesar los gráficos de una computadora?",
                opciones: ["CPU", "GPU", "RAM", "SSD"],
                correcta: 1
            },
            {
                pregunta: "¿Qué protocolo se usa para enviar correos electrónicos?",
                opciones: ["HTTP", "FTP", "SMTP", "TCP"],
                correcta: 2
            },
            {
                pregunta: "¿Cuál de estos NO es un navegador web?",
                opciones: ["Chrome", "Firefox", "Excel", "Edge"],
                correcta: 2
            },
            {
                pregunta: "¿Qué es la nube ('Cloud Computing')?",
                opciones: ["Un tipo de virus", "Almacenamiento y servicios en internet", "Un hardware especial", "Un sistema operativo"],
                correcta: 1
            },
            {
                pregunta: "¿Qué significa 'IoT' (Internet de las Cosas)?",
                opciones: ["Internet of Things", "Internet on Time", "Input Output Technology", "Internal Online Transfer"],
                correcta: 0
            },
            {
                pregunta: "¿Qué es un robot?",
                opciones: ["Un programa de computadora", "Una máquina programable que realiza tareas", "Un tipo de red social", "Un sensor de luz"],
                correcta: 1
            },
            {
                pregunta: "¿Qué lenguaje es conocido por su uso en inteligencia artificial?",
                opciones: ["HTML", "Python", "CSS", "SQL"],
                correcta: 1
            },
            {
                pregunta: "¿Qué significa 'PDF'?",
                opciones: ["Portable Document Format", "Personal Data File", "Print Document File", "Public Digital Format"],
                correcta: 0
            },
            {
                pregunta: "¿Qué es el 'código binario'?",
                opciones: ["Un lenguaje de programación moderno", "Un sistema de números usando 0 y 1", "Un tipo de virus", "Un formato de imagen"],
                correcta: 1
            }
        ]
    },

    entretenimiento: {
        nombre: "Entretenimiento",
        icono: "🎬",
        color: "cat-entretenimiento",
        preguntas: [
            {
                pregunta: "¿Quién es el protagonista de la saga 'Harry Potter'?",
                opciones: ["Ron Weasley", "Hermione Granger", "Harry Potter", "Draco Malfoy"],
                correcta: 2
            },
            {
                pregunta: "¿En qué deporte se usa una pelota en una cancha con aros?",
                opciones: ["Fútbol", "Baloncesto", "Tenis", "Voleibol"],
                correcta: 1
            },
            {
                pregunta: "¿Qué empresa creó el personaje de Mario Bros?",
                opciones: ["Sega", "Sony", "Nintendo", "Microsoft"],
                correcta: 2
            },
            {
                pregunta: "¿Cuál es el deporte más popular del mundo?",
                opciones: ["Baloncesto", "Críquet", "Fútbol", "Tenis"],
                correcta: 2
            },
            {
                pregunta: "¿Quién pintó 'La noche estrellada'?",
                opciones: ["Pablo Picasso", "Vincent van Gogh", "Claude Monet", "Salvador Dalí"],
                correcta: 1
            },
            {
                pregunta: "¿En qué serie aparece el personaje 'Eleven'?",
                opciones: ["The Witcher", "Stranger Things", "Dark", "Money Heist"],
                correcta: 1
            },
            {
                pregunta: "¿Cuántos jugadores tiene un equipo de fútbol en el campo?",
                opciones: ["9", "10", "11", "12"],
                correcta: 2
            },
            {
                pregunta: "¿Qué anime sigue las aventuras de un ninja llamado Naruto?",
                opciones: ["Dragon Ball", "One Piece", "Naruto", "Bleach"],
                correcta: 2
            },
            {
                pregunta: "¿Quién es el director de la película 'Titanic'?",
                opciones: ["Steven Spielberg", "James Cameron", "Christopher Nolan", "Martin Scorsese"],
                correcta: 1
            },
            {
                pregunta: "¿En qué país se originaron los Juegos Olímpicos?",
                opciones: ["Roma", "Grecia", "Egipto", "China"],
                correcta: 1
            },
            {
                pregunta: "¿Qué personaje de Disney es un león que se convierte en rey?",
                opciones: ["Baloo", "Simba", "Timón", "Scar"],
                correcta: 1
            },
            {
                pregunta: "¿Cuál es el videojuego más vendido de todos los tiempos?",
                opciones: ["Tetris", "Minecraft", "GTA V", "Wii Sports"],
                correcta: 1
            },
            {
                pregunta: "¿Qué banda británica es conocida como 'The Fab Four'?",
                opciones: ["The Rolling Stones", "The Beatles", "Queen", "Pink Floyd"],
                correcta: 1
            },
            {
                pregunta: "¿En qué película aparece el personaje 'Iron Man'?",
                opciones: ["DC Comics", "Marvel", "Star Wars", "Harry Potter"],
                correcta: 1
            },
            {
                pregunta: "¿Qué deporte practica Lionel Messi profesionalmente?",
                opciones: ["Baloncesto", "Tenis", "Fútbol", "Golf"],
                correcta: 2
            },
            {
                pregunta: "¿Cuál es el nombre del ratón mascot de Disney?",
                opciones: ["Jerry", "Stuart", "Mickey Mouse", "Pinky"],
                correcta: 2
            },
            {
                pregunta: "¿Qué serie animada sigue a un niño con una cabeza en forma de balón de fútbol?",
                opciones: ["Hey Arnold!", "Rugrats", "Doug", "Rocket Power"],
                correcta: 0
            },
            {
                pregunta: "¿En qué año se estrenó la primera película de Star Wars?",
                opciones: ["1975", "1977", "1980", "1983"],
                correcta: 1
            },
            {
                pregunta: "¿Qué consola de videojuegos usa los controles llamados 'Joy-Con'?",
                opciones: ["PlayStation 5", "Xbox Series X", "Nintendo Switch", "Steam Deck"],
                correcta: 2
            },
            {
                pregunta: "¿Quién es el autor de la saga 'Juego de Tronos'?",
                opciones: ["J.R.R. Tolkien", "George R.R. Martin", "J.K. Rowling", "Stephen King"],
                correcta: 1
            }
        ]
    }
};