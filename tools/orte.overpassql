[out:json][timeout:120][maxsize:100000000][bbox:48.95,7.35,49.65,8.25];
(
  nwr["historic"="castle"];
  nwr["historic"="ruins"]["ruins"="castle"];
  node["natural"="peak"]["name"];
  nwr["tourism"~"^(alpine_hut|wilderness_hut)$"];
  nwr["amenity"~"^(restaurant|cafe|biergarten)$"]["operator"~"Pfälzerwald|PWV|Naturfreunde",i];
  nwr["amenity"~"^(restaurant|cafe|biergarten)$"]["name"~"[Hh]ütte|PWV|Naturfreundehaus|Waldhaus"];
  nwr["tourism"="viewpoint"]["name"];
  nwr["man_made"="tower"]["tower:type"="observation"];
  node["natural"="spring"]["name"];
  nwr["amenity"="parking"]["name"~"Wanderparkplatz|Wander-Parkplatz",i];
);
out center tags;
