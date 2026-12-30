# Каталог 3D-моделей и исходников

В игре (`public/models/` и `public/textures/`) подключены оптимизированные версии моделей, чтобы сцена быстро загружалась и плавно работала в браузере.

## `cars/` — транспорт во дворе и у метро
| Исходник | В игре | Примечание |
| --- | --- | --- |
| `2019-ford-mustang-rtr-spec5-10th-anniversary.zip` | `public/models/mustang_rtr5.fbx` + `public/textures/rtr5/` | Западный ряд у двора |
| `ford-mustang-roush-2019-stage-3.zip` | `public/models/mustang_roush.glb` | QEM-оптимизация, прозрачные стёкла |
| `lada-largus.zip` | `public/models/lada_largus.glb` | Убран асфальтный скат, QEM 45k треугольников |
| `dirty-minibus-raw.zip` | `public/models/gazel.glb` | QEM 45k треугольников без разрывов |
| `vaz-2114-archive.zip` (`Archive (4).zip`) | `public/models/vaz_2114.glb` | Убран скан земли, QEM 42k треугольников, у дороги к метро |

## `buildings/` — советские дома и окружение
| Исходник | В игре | Примечание |
| --- | --- | --- |
| `panelka.zip` | `public/models/panelka.glb` | Панельные дома по бокам двора |
| `residential-building-moscow.zip` | `public/models/moscow_12fl.fbx` + `public/textures/models/` | 12-этажки на заднем плане |
| `soviet_tall/` (`models3`) | `public/models/soviet_tall.fbx` + `public/textures/soviet_tall/` | PBR-текстуры ужаты до 512px (175 КБ вместо 140 МБ) |
| `khrushchevka/` (`Models/models1`) | `public/models/khrushchevka.glb` | Запечённая комната-хрущёвка, QEM 75k треугольников, 3.2 МБ |

## `props/` — интерьер, еда и ретро-предметы
| Исходник | В игре | Примечание |
| --- | --- | --- |
| `shawarma.zip` | `public/models/shawarma.fbx` | Шаурма на кухне |
| `post-soviet-retro-dining-asset-pack.zip` | `public/models/soviet_dining_pack.glb` | Посуда и чайный набор |
| `russian-food-2000s-food-asset-pack.zip` | `public/models/russian_food_2000s.glb` | 25 продуктов 2000-х в кв. 46/47/48 |
| `90-th-retro-room-with-tetris-handheld.zip` | `public/textures/retro/` | Постеры, тетрис и декор 90-х |
| `nostalgia-25d-asset-pack-snacks-retro-items.zip` | `public/textures/snacks/` | Снеки и Nokia 3310 |
| `soviet_furniture_pack/` (`model4`) | `public/models/model4/*.fbx` | Подключены люстра, чайник, радио и дисковый телефон |
| `tovar-eda` (исходный дубль удалён) | `public/models/tovar_eda.glb` | 18 товаров 2000-х без потерь геометрии |

## `textures_only/` — только текстуры без 3D-геометрии
- `model6_zap/` — текстуры `ZAP*.jpg`
- `model8_food/` — PBR-текстуры еды и дерева
- `model9_bus_stop/` — текстуры остановки
- `model10_lada18/` — текстуры `LADA_18.*.jpg`
- `modeks2_retro/` — ретро-текстуры книг, кассет, консолей и полов

## `pending_rar/` — требует распаковки
- `Granta.rar` — архив в формате RAR (удалён точный дубликат из `model7/`). В контейнере нет `unrar`/`7z`, поэтому для добавления в игру перезалейте модель как `.zip` или `.glb`.
