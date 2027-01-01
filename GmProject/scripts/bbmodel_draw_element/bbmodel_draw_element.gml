/// @arg element
/// @arg place

function bbmodel_draw_element(element, place)
{
	var faces, from, to, w, h, d, ux, uy;
	faces = element[?"faces"]
	from = bbmodel_get_vec3(element[?"from"])
	to = bbmodel_get_vec3(element[?"to"])
	w = abs(to[X] - from[X])
	h = abs(to[Y] - from[Y])
	d = abs(to[Z] - from[Z])
	ux = place[X] + d
	uy = place[Y] + d

	bbmodel_draw_face(faces[?"north"], ux, uy, w, h, 0)
	bbmodel_draw_face(faces[?"west"], ux + w, uy, d, h, 0)
	bbmodel_draw_face(faces[?"south"], ux + w + d, uy, w, h, 0)
	bbmodel_draw_face(faces[?"east"], ux - d, uy, d, h, 0)
	bbmodel_draw_face(faces[?"up"], ux, uy - d, w, d, 180)
	bbmodel_draw_face(faces[?"down"], ux + w, uy - d, w, d, 180)
}
