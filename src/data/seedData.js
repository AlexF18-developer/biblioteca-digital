import { Timestamp } from 'firebase/firestore';
import { buildOpenLibraryCoverUrl } from '../utils/covers';
import { addDays } from '../utils/format';
import { DESCRIPCIONES } from './descripciones';

const CATEGORIAS = [
  { id: 'cat-tecnologia', nombre: 'Tecnología', descripcion: 'Programación, ingeniería de software y ciencias de la computación.', iconoUrl: '#4F46E5', activo: true },
  { id: 'cat-ficcion', nombre: 'Ficción', descripcion: 'Novelas, clásicos universales y literatura latinoamericana.', iconoUrl: '#C2410C', activo: true },
  { id: 'cat-historia', nombre: 'Historia', descripcion: 'Civilizaciones, imperios y la historia de la humanidad.', iconoUrl: '#A16207', activo: true },
  { id: 'cat-ciencia', nombre: 'Ciencia', descripcion: 'Física, astronomía, biología y divulgación científica.', iconoUrl: '#0F766E', activo: true },
  { id: 'cat-negocios', nombre: 'Negocios', descripcion: 'Emprendimiento, hábitos, productividad y toma de decisiones.', iconoUrl: '#BE185D', activo: true },
  { id: 'cat-poesia', nombre: 'Poesía', descripcion: 'Antologías y poemarios de autores clásicos y contemporáneos.', iconoUrl: '#6D28D9', activo: true },
  { id: 'cat-filosofia', nombre: 'Filosofía', descripcion: 'Pensamiento clásico y contemporáneo, ética y vida buena.', iconoUrl: '#475569', activo: true },
  { id: 'cat-psicologia', nombre: 'Psicología', descripcion: 'Mente, conducta, bienestar y desarrollo personal.', iconoUrl: '#0E7490', activo: true },
  { id: 'cat-biografias', nombre: 'Biografías', descripcion: 'Vidas e historias reales de personajes que marcaron su época.', iconoUrl: '#9A3412', activo: true },
  { id: 'cat-misterio', nombre: 'Misterio y policial', descripcion: 'Novela negra, intriga y detectives.', iconoUrl: '#7F1D1D', activo: true },
  { id: 'cat-infantil', nombre: 'Infantil y juvenil', descripcion: 'Aventuras y clásicos para lectores jóvenes.', iconoUrl: '#CA8A04', activo: true },
  { id: 'cat-matematicas', nombre: 'Matemáticas', descripcion: 'Lógica, números y divulgación matemática.', iconoUrl: '#1D4ED8', activo: true },
  { id: 'cat-arte', nombre: 'Arte y diseño', descripcion: 'Historia del arte, diseño y experiencia de usuario.', iconoUrl: '#BE123C', activo: true },
  { id: 'cat-comics', nombre: 'Cómics y novelas gráficas', descripcion: 'Cómics, manga occidental y novelas gráficas.', iconoUrl: '#DB2777', activo: true },
  { id: 'cat-historias', nombre: 'Historias y relatos', descripcion: 'Cuentos, relatos breves y colecciones de historias.', iconoUrl: '#15803D', activo: true },
];

const LIBROS = [
  { id: 'lib-clean-code', titulo: 'Clean Code', autor: 'Robert C. Martin', isbn: '978-0132350884', categoriaId: 'cat-tecnologia', editorial: 'Prentice Hall', anioPublicacion: 2008, stockTotal: 4 },
  { id: 'lib-pragmatic-programmer', titulo: 'The Pragmatic Programmer', autor: 'David Thomas, Andrew Hunt', isbn: '978-0135957059', categoriaId: 'cat-tecnologia', editorial: 'Addison-Wesley', anioPublicacion: 2019, stockTotal: 3 },
  { id: 'lib-design-patterns', titulo: 'Design Patterns', autor: 'Gamma, Helm, Johnson, Vlissides', isbn: '978-0201633610', categoriaId: 'cat-tecnologia', editorial: 'Addison-Wesley', anioPublicacion: 1994, stockTotal: 2 },
  { id: 'lib-refactoring', titulo: 'Refactoring', autor: 'Martin Fowler', isbn: '978-0134757599', categoriaId: 'cat-tecnologia', editorial: 'Addison-Wesley', anioPublicacion: 2018, stockTotal: 2 },
  { id: 'lib-intro-algorithms', titulo: 'Introduction to Algorithms', autor: 'Cormen, Leiserson, Rivest, Stein', isbn: '978-0262033848', categoriaId: 'cat-tecnologia', editorial: 'MIT Press', anioPublicacion: 2009, stockTotal: 1 },
  { id: 'lib-cien-anios', titulo: 'Cien años de soledad', autor: 'Gabriel García Márquez', isbn: '978-0307474728', categoriaId: 'cat-ficcion', editorial: 'Vintage Español', anioPublicacion: 2009, stockTotal: 5 },
  { id: 'lib-1984', titulo: '1984', autor: 'George Orwell', isbn: '978-0451524935', categoriaId: 'cat-ficcion', editorial: 'Signet Classics', anioPublicacion: 1961, stockTotal: 3 },
  { id: 'lib-principito', titulo: 'The Little Prince', autor: 'Antoine de Saint-Exupéry', isbn: '978-0156012195', categoriaId: 'cat-ficcion', editorial: 'Harcourt', anioPublicacion: 2000, stockTotal: 4 },
  { id: 'lib-quijote', titulo: 'Don Quixote', autor: 'Miguel de Cervantes', isbn: '978-0060934347', categoriaId: 'cat-ficcion', editorial: 'Ecco', anioPublicacion: 2005, stockTotal: 2 },
  { id: 'lib-fahrenheit', titulo: 'Fahrenheit 451', autor: 'Ray Bradbury', isbn: '978-1451673319', categoriaId: 'cat-ficcion', editorial: 'Simon & Schuster', anioPublicacion: 2012, stockTotal: 1 },
  { id: 'lib-sapiens', titulo: 'Sapiens', autor: 'Yuval Noah Harari', isbn: '978-0062316097', categoriaId: 'cat-historia', editorial: 'Harper', anioPublicacion: 2015, stockTotal: 4 },
  { id: 'lib-guns-germs', titulo: 'Guns, Germs, and Steel', autor: 'Jared Diamond', isbn: '978-0393317558', categoriaId: 'cat-historia', editorial: 'W. W. Norton', anioPublicacion: 1999, stockTotal: 2 },
  { id: 'lib-silk-roads', titulo: 'The Silk Roads', autor: 'Peter Frankopan', isbn: '978-1101912379', categoriaId: 'cat-historia', editorial: 'Vintage', anioPublicacion: 2017, stockTotal: 2 },
  { id: 'lib-brief-history', titulo: 'A Brief History of Time', autor: 'Stephen Hawking', isbn: '978-0553380163', categoriaId: 'cat-ciencia', editorial: 'Bantam', anioPublicacion: 1998, stockTotal: 3 },
  { id: 'lib-cosmos', titulo: 'Cosmos', autor: 'Carl Sagan', isbn: '978-0345539434', categoriaId: 'cat-ciencia', editorial: 'Ballantine Books', anioPublicacion: 2013, stockTotal: 3 },
  { id: 'lib-selfish-gene', titulo: 'The Selfish Gene', autor: 'Richard Dawkins', isbn: '978-0198788607', categoriaId: 'cat-ciencia', editorial: 'Oxford University Press', anioPublicacion: 2016, stockTotal: 2 },
  { id: 'lib-atomic-habits', titulo: 'Atomic Habits', autor: 'James Clear', isbn: '978-0735211292', categoriaId: 'cat-negocios', editorial: 'Avery', anioPublicacion: 2018, stockTotal: 5 },
  { id: 'lib-lean-startup', titulo: 'The Lean Startup', autor: 'Eric Ries', isbn: '978-0307887894', categoriaId: 'cat-negocios', editorial: 'Crown Business', anioPublicacion: 2011, stockTotal: 2 },
  { id: 'lib-thinking-fast', titulo: 'Thinking, Fast and Slow', autor: 'Daniel Kahneman', isbn: '978-0374275631', categoriaId: 'cat-negocios', editorial: 'Farrar, Straus and Giroux', anioPublicacion: 2011, stockTotal: 3 },
  { id: 'lib-clean-architecture', titulo: 'Clean Architecture', autor: 'Robert C. Martin', isbn: '978-0134494166', categoriaId: 'cat-tecnologia', editorial: 'Prentice Hall', anioPublicacion: 2017, stockTotal: 3 },
  { id: 'lib-ddia', titulo: 'Designing Data-Intensive Applications', autor: 'Martin Kleppmann', isbn: '978-1449373320', categoriaId: 'cat-tecnologia', editorial: 'O\'Reilly Media', anioPublicacion: 2017, stockTotal: 2 },
  { id: 'lib-eloquent-js', titulo: 'Eloquent JavaScript', autor: 'Marijn Haverbeke', isbn: '978-1593279509', categoriaId: 'cat-tecnologia', editorial: 'No Starch Press', anioPublicacion: 2018, stockTotal: 3 },
  { id: 'lib-code-complete', titulo: 'Code Complete', autor: 'Steve McConnell', isbn: '978-0735619678', categoriaId: 'cat-tecnologia', editorial: 'Microsoft Press', anioPublicacion: 2004, stockTotal: 2 },
  { id: 'lib-alquimista', titulo: 'The Alchemist', autor: 'Paulo Coelho', isbn: '978-0062315007', categoriaId: 'cat-ficcion', editorial: 'HarperOne', anioPublicacion: 2014, stockTotal: 4 },
  { id: 'lib-orgullo', titulo: 'Pride and Prejudice', autor: 'Jane Austen', isbn: '978-0141439518', categoriaId: 'cat-ficcion', editorial: 'Penguin Classics', anioPublicacion: 2002, stockTotal: 3 },
  { id: 'lib-crimen-castigo', titulo: 'Crime and Punishment', autor: 'Fiódor Dostoievski', isbn: '978-0143107637', categoriaId: 'cat-ficcion', editorial: 'Penguin Classics', anioPublicacion: 2002, stockTotal: 2 },
  { id: 'lib-amor-colera', titulo: 'El amor en los tiempos del cólera', autor: 'Gabriel García Márquez', isbn: '978-0307389732', categoriaId: 'cat-ficcion', editorial: 'Vintage Español', anioPublicacion: 2008, stockTotal: 3 },
  { id: 'lib-homo-deus', titulo: 'Homo Deus', autor: 'Yuval Noah Harari', isbn: '978-0062464316', categoriaId: 'cat-historia', editorial: 'Harper', anioPublicacion: 2017, stockTotal: 3 },
  { id: 'lib-spqr', titulo: 'SPQR', autor: 'Mary Beard', isbn: '978-1631492228', categoriaId: 'cat-historia', editorial: 'Liveright', anioPublicacion: 2015, stockTotal: 2 },
  { id: 'lib-astrophysics', titulo: 'Astrophysics for People in a Hurry', autor: 'Neil deGrasse Tyson', isbn: '978-0393609394', categoriaId: 'cat-ciencia', editorial: 'W. W. Norton', anioPublicacion: 2017, stockTotal: 3 },
  { id: 'lib-zero-to-one', titulo: 'Zero to One', autor: 'Peter Thiel', isbn: '978-0804139298', categoriaId: 'cat-negocios', editorial: 'Crown Business', anioPublicacion: 2014, stockTotal: 3 },
  { id: 'lib-good-to-great', titulo: 'Good to Great', autor: 'Jim Collins', isbn: '978-0066620992', categoriaId: 'cat-negocios', editorial: 'Harper Business', anioPublicacion: 2001, stockTotal: 2 },
  { id: 'lib-rich-dad', titulo: 'Rich Dad Poor Dad', autor: 'Robert T. Kiyosaki', isbn: '978-1612680194', categoriaId: 'cat-negocios', editorial: 'Plata Publishing', anioPublicacion: 2017, stockTotal: 3 },
  { id: 'lib-meditations', titulo: 'Meditations', autor: 'Marco Aurelio', isbn: '978-0812968255', categoriaId: 'cat-filosofia', editorial: 'Modern Library', anioPublicacion: 2002, stockTotal: 3 },
  { id: 'lib-republic', titulo: 'The Republic', autor: 'Platón', isbn: '978-0140455113', categoriaId: 'cat-filosofia', editorial: 'Penguin Classics', anioPublicacion: 2007, stockTotal: 2 },
  { id: 'lib-man-search', titulo: 'Man\'s Search for Meaning', autor: 'Viktor E. Frankl', isbn: '978-0807014271', categoriaId: 'cat-psicologia', editorial: 'Beacon Press', anioPublicacion: 2006, stockTotal: 3 },
  { id: 'lib-flow', titulo: 'Flow', autor: 'Mihaly Csikszentmihalyi', isbn: '978-0061339202', categoriaId: 'cat-psicologia', editorial: 'Harper Perennial', anioPublicacion: 2008, stockTotal: 2 },
  { id: 'lib-influence', titulo: 'Influence', autor: 'Robert B. Cialdini', isbn: '978-0061241895', categoriaId: 'cat-psicologia', editorial: 'Harper Business', anioPublicacion: 2006, stockTotal: 2 },
  { id: 'lib-steve-jobs', titulo: 'Steve Jobs', autor: 'Walter Isaacson', isbn: '978-1451648539', categoriaId: 'cat-biografias', editorial: 'Simon & Schuster', anioPublicacion: 2011, stockTotal: 3 },
  { id: 'lib-long-walk', titulo: 'Long Walk to Freedom', autor: 'Nelson Mandela', isbn: '978-0316548182', categoriaId: 'cat-biografias', editorial: 'Little, Brown', anioPublicacion: 1995, stockTotal: 2 },
  { id: 'lib-becoming', titulo: 'Becoming', autor: 'Michelle Obama', isbn: '978-1524763138', categoriaId: 'cat-biografias', editorial: 'Crown', anioPublicacion: 2018, stockTotal: 3 },
  { id: 'lib-orient-express', titulo: 'Murder on the Orient Express', autor: 'Agatha Christie', isbn: '978-0062693662', categoriaId: 'cat-misterio', editorial: 'William Morrow', anioPublicacion: 2017, stockTotal: 3 },
  { id: 'lib-none-left', titulo: 'And Then There Were None', autor: 'Agatha Christie', isbn: '978-0062073488', categoriaId: 'cat-misterio', editorial: 'William Morrow', anioPublicacion: 2011, stockTotal: 2 },
  { id: 'lib-dragon-tattoo', titulo: 'The Girl with the Dragon Tattoo', autor: 'Stieg Larsson', isbn: '978-0307454546', categoriaId: 'cat-misterio', editorial: 'Vintage Crime', anioPublicacion: 2011, stockTotal: 2 },
  { id: 'lib-neruda', titulo: 'Twenty Love Poems and a Song of Despair', autor: 'Pablo Neruda', isbn: '978-0143039990', categoriaId: 'cat-poesia', editorial: 'Penguin Classics', anioPublicacion: 2006, stockTotal: 3 },
  { id: 'lib-milk-honey', titulo: 'Milk and Honey', autor: 'Rupi Kaur', isbn: '978-1449474256', categoriaId: 'cat-poesia', editorial: 'Andrews McMeel', anioPublicacion: 2015, stockTotal: 4 },
  { id: 'lib-sun-flowers', titulo: 'The Sun and Her Flowers', autor: 'Rupi Kaur', isbn: '978-1449486792', categoriaId: 'cat-poesia', editorial: 'Andrews McMeel', anioPublicacion: 2017, stockTotal: 3 },
  { id: 'lib-harry-potter', titulo: 'Harry Potter and the Sorcerer\'s Stone', autor: 'J. K. Rowling', isbn: '978-0590353427', categoriaId: 'cat-infantil', editorial: 'Scholastic', anioPublicacion: 1998, stockTotal: 4 },
  { id: 'lib-hobbit', titulo: 'The Hobbit', autor: 'J. R. R. Tolkien', isbn: '978-0547928227', categoriaId: 'cat-infantil', editorial: 'Houghton Mifflin', anioPublicacion: 2012, stockTotal: 3 },
  { id: 'lib-matilda', titulo: 'Matilda', autor: 'Roald Dahl', isbn: '978-0142410370', categoriaId: 'cat-infantil', editorial: 'Puffin Books', anioPublicacion: 2007, stockTotal: 3 },
  { id: 'lib-charlotte', titulo: 'Charlotte\'s Web', autor: 'E. B. White', isbn: '978-0064400558', categoriaId: 'cat-infantil', editorial: 'HarperCollins', anioPublicacion: 2001, stockTotal: 3 },
  { id: 'lib-fermat', titulo: 'Fermat\'s Enigma', autor: 'Simon Singh', isbn: '978-0802713315', categoriaId: 'cat-matematicas', editorial: 'Walker Books', anioPublicacion: 2002, stockTotal: 2 },
  { id: 'lib-not-wrong', titulo: 'How Not to Be Wrong', autor: 'Jordan Ellenberg', isbn: '978-0143127536', categoriaId: 'cat-matematicas', editorial: 'Penguin Books', anioPublicacion: 2015, stockTotal: 2 },
  { id: 'lib-geb', titulo: 'Gödel, Escher, Bach', autor: 'Douglas Hofstadter', isbn: '978-0465026562', categoriaId: 'cat-matematicas', editorial: 'Basic Books', anioPublicacion: 1999, stockTotal: 1 },
  { id: 'lib-story-art', titulo: 'The Story of Art', autor: 'E. H. Gombrich', isbn: '978-0714832470', categoriaId: 'cat-arte', editorial: 'Phaidon', anioPublicacion: 1995, stockTotal: 2 },
  { id: 'lib-dont-make-think', titulo: 'Don\'t Make Me Think', autor: 'Steve Krug', isbn: '978-0321965516', categoriaId: 'cat-arte', editorial: 'New Riders', anioPublicacion: 2014, stockTotal: 3 },
  { id: 'lib-everyday-things', titulo: 'The Design of Everyday Things', autor: 'Don Norman', isbn: '978-0465050659', categoriaId: 'cat-arte', editorial: 'Basic Books', anioPublicacion: 2013, stockTotal: 2 },
  { id: 'lib-ways-seeing', titulo: 'Ways of Seeing', autor: 'John Berger', isbn: '978-0140135152', categoriaId: 'cat-arte', editorial: 'Penguin Books', anioPublicacion: 1990, stockTotal: 2 },
  { id: 'lib-maus', titulo: 'Maus', autor: 'Art Spiegelman', isbn: '978-0679406419', categoriaId: 'cat-comics', editorial: 'Pantheon', anioPublicacion: 1986, stockTotal: 2 },
  { id: 'lib-watchmen', titulo: 'Watchmen', autor: 'Alan Moore, Dave Gibbons', isbn: '978-1401245252', categoriaId: 'cat-comics', editorial: 'DC Comics', anioPublicacion: 2019, stockTotal: 2 },
  { id: 'lib-persepolis', titulo: 'Persepolis', autor: 'Marjane Satrapi', isbn: '978-0375714832', categoriaId: 'cat-comics', editorial: 'Pantheon', anioPublicacion: 2004, stockTotal: 2 },
  { id: 'lib-dark-knight', titulo: 'Batman: The Dark Knight Returns', autor: 'Frank Miller', isbn: '978-1563893421', categoriaId: 'cat-comics', editorial: 'DC Comics', anioPublicacion: 1997, stockTotal: 2 },
  { id: 'lib-understanding-comics', titulo: 'Understanding Comics', autor: 'Scott McCloud', isbn: '978-0060976255', categoriaId: 'cat-comics', editorial: 'William Morrow', anioPublicacion: 1994, stockTotal: 2 },
  { id: 'lib-ficciones', titulo: 'Ficciones', autor: 'Jorge Luis Borges', isbn: '978-0802130303', categoriaId: 'cat-historias', editorial: 'Grove Press', anioPublicacion: 1994, stockTotal: 3 },
  { id: 'lib-grimm', titulo: 'The Complete Grimm\'s Fairy Tales', autor: 'Jacob y Wilhelm Grimm', isbn: '978-0394709307', categoriaId: 'cat-historias', editorial: 'Pantheon', anioPublicacion: 1976, stockTotal: 2 },
  { id: 'lib-dubliners', titulo: 'Dubliners', autor: 'James Joyce', isbn: '978-0486268705', categoriaId: 'cat-historias', editorial: 'Dover Publications', anioPublicacion: 1991, stockTotal: 2 },
  { id: 'lib-interpreter', titulo: 'Interpreter of Maladies', autor: 'Jhumpa Lahiri', isbn: '978-0618101368', categoriaId: 'cat-historias', editorial: 'Mariner Books', anioPublicacion: 2000, stockTotal: 2 },
  { id: 'lib-metamorphosis', titulo: 'The Metamorphosis', autor: 'Franz Kafka', isbn: '978-0553213690', categoriaId: 'cat-historias', editorial: 'Bantam Classics', anioPublicacion: 1972, stockTotal: 3 },
  { id: 'lib-apology', titulo: 'A Mathematician\'s Apology', autor: 'G. H. Hardy', isbn: '978-0521427067', categoriaId: 'cat-matematicas', editorial: 'Cambridge University Press', anioPublicacion: 1992, stockTotal: 2 },
  { id: 'lib-calculus', titulo: 'Calculus: Early Transcendentals', autor: 'James Stewart', isbn: '978-1285740621', categoriaId: 'cat-matematicas', editorial: 'Cengage Learning', anioPublicacion: 2015, stockTotal: 3 },
  { id: 'lib-linear-algebra', titulo: 'Linear Algebra Done Right', autor: 'Sheldon Axler', isbn: '978-3319110790', categoriaId: 'cat-matematicas', editorial: 'Springer', anioPublicacion: 2015, stockTotal: 2 },
  { id: 'lib-concrete-math', titulo: 'Concrete Mathematics', autor: 'Graham, Knuth, Patashnik', isbn: '978-0201558029', categoriaId: 'cat-matematicas', editorial: 'Addison-Wesley', anioPublicacion: 1994, stockTotal: 1 },
  { id: 'lib-naked-stats', titulo: 'Naked Statistics', autor: 'Charles Wheelan', isbn: '978-0393347777', categoriaId: 'cat-matematicas', editorial: 'W. W. Norton', anioPublicacion: 2014, stockTotal: 3 },
  { id: 'lib-euclid', titulo: 'Euclid\'s Elements', autor: 'Euclides', isbn: '978-1888009194', categoriaId: 'cat-matematicas', editorial: 'Green Lion Press', anioPublicacion: 2002, stockTotal: 2 },
  { id: 'lib-prime-obsession', titulo: 'Prime Obsession', autor: 'John Derbyshire', isbn: '978-0452285262', categoriaId: 'cat-matematicas', editorial: 'Plume', anioPublicacion: 2004, stockTotal: 2 },
];

const LECTORES = [
  { id: 'lec-001', nombreCompleto: 'Ana Torres Quispe', dni: '71234567', correo: 'ana.torres@email.com', telefono: '987654321', direccion: 'Av. Central 450, Miraflores', diasRegistro: 120, estadoCuenta: 'activo' },
  { id: 'lec-002', nombreCompleto: 'Luis Ramírez Paredes', dni: '70987654', correo: 'luis.ramirez@email.com', telefono: '956123478', direccion: 'Jr. Las Flores 123, Surco', diasRegistro: 95, estadoCuenta: 'activo' },
  { id: 'lec-003', nombreCompleto: 'María Fernanda Salas', dni: '72345610', correo: 'mfernanda.salas@email.com', telefono: '945678123', direccion: 'Calle Los Pinos 78, San Isidro', diasRegistro: 60, estadoCuenta: 'activo' },
  { id: 'lec-004', nombreCompleto: 'Jorge Huamán Ccori', dni: '45678912', correo: 'jorge.huaman@email.com', telefono: '934567812', direccion: 'Av. Brasil 1890, Pueblo Libre', diasRegistro: 200, estadoCuenta: 'sancionado' },
  { id: 'lec-005', nombreCompleto: 'Valeria Mendoza Ríos', dni: '73456128', correo: 'valeria.mendoza@email.com', telefono: '923456781', direccion: 'Jr. Huallaga 345, Cercado de Lima', diasRegistro: 30, estadoCuenta: 'activo' },
  { id: 'lec-006', nombreCompleto: 'Diego Castillo Vega', dni: '74561239', correo: 'diego.castillo@email.com', telefono: '912345678', direccion: 'Av. Arequipa 2200, Lince', diasRegistro: 15, estadoCuenta: 'activo' },
];

/** diasPrestamo / diasLimite / diasDevolucion son relativos a "hoy" (negativo = pasado). */
const PRESTAMOS = [
  { id: 'pre-001', libroId: 'lib-clean-code', lectorId: 'lec-001', diasPrestamo: -5, diasLimite: 9, diasDevolucion: null, renovaciones: 0, observaciones: 'Buen estado, sin marcas.', estado: 'activo' },
  { id: 'pre-002', libroId: 'lib-cien-anios', lectorId: 'lec-002', diasPrestamo: -10, diasLimite: 11, diasDevolucion: null, renovaciones: 1, observaciones: 'Lomo ligeramente desgastado.', estado: 'activo' },
  { id: 'pre-003', libroId: 'lib-intro-algorithms', lectorId: 'lec-003', diasPrestamo: -3, diasLimite: 11, diasDevolucion: null, renovaciones: 0, observaciones: 'Ejemplar único, manipular con cuidado.', estado: 'activo' },
  { id: 'pre-004', libroId: 'lib-fahrenheit', lectorId: 'lec-005', diasPrestamo: -20, diasLimite: -6, diasDevolucion: null, renovaciones: 0, observaciones: 'Entregado en buen estado.', estado: 'atrasado' },
  { id: 'pre-005', libroId: 'lib-sapiens', lectorId: 'lec-001', diasPrestamo: -40, diasLimite: -26, diasDevolucion: -28, renovaciones: 0, observaciones: 'Devuelto en perfecto estado.', estado: 'devuelto' },
  { id: 'pre-006', libroId: 'lib-atomic-habits', lectorId: 'lec-006', diasPrestamo: -25, diasLimite: -4, diasDevolucion: -6, renovaciones: 1, observaciones: 'Devuelto con subrayado leve en lápiz.', estado: 'devuelto' },
  { id: 'pre-007', libroId: 'lib-atomic-habits', lectorId: 'lec-002', diasPrestamo: -2, diasLimite: 12, diasDevolucion: null, renovaciones: 0, observaciones: '', estado: 'activo' },
];

const ts = (now, days) => Timestamp.fromDate(addDays(now, days));

/**
 * Construye los documentos del seed con stock y contadores coherentes
 * con los préstamos activos/atrasados de muestra.
 */
export function buildSeedData(now = new Date()) {
  const abiertos = PRESTAMOS.filter((p) => p.estado !== 'devuelto');
  const countBy = (key, id) => abiertos.filter((p) => p[key] === id).length;

  const categorias = CATEGORIAS.map((categoria) => ({
    ...categoria,
    cantidadLibros: LIBROS.filter((libro) => libro.categoriaId === categoria.id).length,
  }));

  const libros = LIBROS.map((libro) => {
    const stockDisponible = libro.stockTotal - countBy('libroId', libro.id);
    return {
      ...libro,
      descripcion: DESCRIPCIONES[libro.id] ?? '',
      portadaUrl: buildOpenLibraryCoverUrl(libro.isbn),
      stockDisponible,
      estado: stockDisponible > 0 ? 'disponible' : 'agotado',
    };
  });

  const lectores = LECTORES.map(({ diasRegistro, ...lector }) => ({
    ...lector,
    fechaRegistro: ts(now, -diasRegistro),
    prestamosActivos: countBy('lectorId', lector.id),
  }));

  const prestamos = PRESTAMOS.map(({ diasPrestamo, diasLimite, diasDevolucion, ...prestamo }) => ({
    ...prestamo,
    fechaPrestamo: ts(now, diasPrestamo),
    fechaLimite: ts(now, diasLimite),
    fechaDevolucion: diasDevolucion === null ? null : ts(now, diasDevolucion),
  }));

  return { categorias, libros, lectores, prestamos };
}
