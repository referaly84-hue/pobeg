# Каталог 3D-моделей и исходников

В игре (`public/models/` и `public/textures/`) подключены оптимизированные версии моделей, чтобы сцена быстро загружалась и плавно работала в браузере.

## `buildings/` — главный двор, советские дома и окружение
| Исходник | В игре | Примечание |
| --- | --- | --- |
| `capital-group-house.zip` | `public/models/capital_group.glb` | **Главный двор (Capital Group)**: 1.23M → 95k QEM треугольников, Z-up → Y-up, 5×1024px JPEG (4.2 МБ) |
| `panelka.zip` | `public/models/panelka.glb` | Панельные дома на дальнем плане по бокам |
| `residential-building-moscow.zip` | `public/models/moscow_12fl.fbx` + `public/textures/models/` | 12-этажки на дальнем горизонте |
| `soviet_tall/` (`models3`) | `public/models/soviet_tall.fbx` + `public/textures/soviet_tall/` | PBR-текстуры ужаты до 512px (175 КБ) |
| `khrushchevka/` (`Models/models1`) | `public/models/khrushchevka.glb` | Запечённая хрущёвка (3.3 МБ), сдвинута на запад |

## `cars/` — транспорт во дворе и у метро
| Исходник | В игре | Примечание |
| --- | --- | --- |
| `2019-ford-mustang-rtr-spec5-10th-anniversary.zip` | `public/models/mustang_rtr5.fbx` + `public/textures/rtr5/` | Западный ряд двора |
| `ford-mustang-roush-2019-stage-3.zip` | `public/models/mustang_roush.glb` | QEM-оптимизация, прозрачные стёкла |
| `lada-largus.zip` | `public/models/lada_largus.glb` | Убран асфальтный скат, QEM 45k |
| `dirty-minibus-raw.zip` | `public/models/gazel.glb` | QEM 45k без разрывов |
| `vaz-2114-archive.zip` | `public/models/vaz_2114.glb` | Убран скан земли, QEM 42k, у дороги к метро |

## `props/` — персонажи, интерьер, еда и ретро-предметы
| Исходник | В игре | Примечание |
| --- | --- | --- |
| `focused_gamer_boy.glb` | `public/models/focused_gamer_boy.glb` | 444k → 30k QEM (1.15 МБ), за столом в кв. 48 (Саша) |
| `g-wc-017.glb` | `public/models/wc_017.glb` | 500k → 20k QEM (0.71 МБ), в углу кв. 46 |
| `shawarma.zip` | `public/models/shawarma.fbx` | Шаурма на кухне |
| `post-soviet-retro-dining-asset-pack.zip` | `public/models/soviet_dining_pack.glb` | Посуда и чайный набор |
| `russian-food-2000s-food-asset-pack.zip` | `public/models/russian_food_2000s.glb` | 25 продуктов 2000-х в кв. 46/47/48 |
| `90-th-retro-room-with-tetris-handheld.zip` | `public/textures/retro/` | Постеры, тетрис и декор 90-х |
| `nostalgia-25d-asset-pack-snacks-retro-items.zip` | `public/textures/snacks/` | Снеки и Nokia 3310 |
| `soviet_furniture_pack/` (`model4`) | `public/models/model4/*.fbx` | Люстра, чайник, радио и дисковый телефон |
| `tovar-eda` | `public/models/tovar_eda.glb` | 18 товаров 2000-х |

## `archive_3ds/` — дополнительные `.3ds` модели (требуют конвертации в `.glb`/`.fbx`)
- `01.zip`, `04.zip`, `1.zip`, `2.zip`, `3.zip`, `4.zip`, `5 (1).zip`, `28dc5eb4...zip`, `abee89d3...zip`, `b81e72a2...zip`, `c473c3d7...zip` — старый формат Autodesk `.3ds`, браузер напрямую не читает.

## `archive_apartments/` — дополнительные интерьеры/проекты (не подключены, чтобы не перегружать сцену)
- `b42763dc...glb` (23 МБ, чистый PBR) и `3c4e9d25...glb` (дубль со старым `pbrSpecularGlossiness`).
- `662b6ae4...zip` (162-мешевый glTF) и `d866747c...zip` (ArchiCAD `.kmz`).
- `3 (1).zip`, `5.zip`, `8.zip`, `81cfc5b5...zip` (вложенные архивы проектов / `.rar`).

## `textures_only/` — только текстуры без 3D-геометрии
- `model6_zap/`, `model8_food/`, `model9_bus_stop/`, `model10_lada18/`, `modeks2_retro/`

## `pending_rar/` — требует распаковки
- `Granta.rar` + `granta_textures/` (в контейнере нет `unrar`/`7z`, перезалейте как `.zip` или `.glb`).
