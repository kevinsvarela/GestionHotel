SET NAMES utf8mb4;

UPDATE tipos_habitacion SET foto_url = 'resources/individual01.jpeg' WHERE nombre = 'Sencilla' AND foto_url IS NULL;
UPDATE tipos_habitacion SET foto_url = 'resources/duo01.jpeg' WHERE nombre = 'Doble' AND foto_url IS NULL;
UPDATE tipos_habitacion SET foto_url = 'resources/trio01.jpeg' WHERE nombre = 'Triple' AND foto_url IS NULL;
UPDATE tipos_habitacion SET foto_url = 'resources/familiar01.jpeg' WHERE nombre = 'Familiar' AND foto_url IS NULL;
UPDATE tipos_habitacion SET foto_url = 'resources/suite01.jpeg' WHERE nombre = 'Suite' AND foto_url IS NULL;
UPDATE tipos_habitacion SET foto_url = 'resources/bungalow01.jpeg' WHERE nombre = 'Bungalow' AND foto_url IS NULL;
