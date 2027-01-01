/// @arg face
/// @arg x
/// @arg y
/// @arg width
/// @arg height
/// @arg turn

function bbmodel_draw_face(face, xx, yy, wid, hei, turn)
{
	if (!ds_map_valid(face) || wid <= 0 || hei <= 0)
		return 0

	var index = face[?"texture"];
	if (!is_real(index) || index < 0 || index >= bbmodel_texture_amount || bbmodel_texture[index] = null || !ds_list_valid(face[?"uv"]))
		return 0

	var uvlist, tex, scale, tw, th, u1, v1, u2, v2, x1, y1, x2, y2, k;
	uvlist = face[?"uv"]
	tex = bbmodel_texture[index]
	scale = bbmodel_texture_scale[index]
	tw = texture_width(tex)
	th = texture_height(tex)
	u1 = uvlist[|0] * scale[X] / tw
	v1 = uvlist[|1] * scale[Y] / th
	u2 = uvlist[|2] * scale[X] / tw
	v2 = uvlist[|3] * scale[Y] / th

	k = bbmodel_texture_zoom
	x1 = round(xx * k)
	y1 = round(yy * k)
	x2 = max(x1 + 1, round((xx + wid) * k))
	y2 = max(y1 + 1, round((yy + hei) * k))
	turn = (turn + value_get_real(face[?"rotation"], 0)) mod 360

	// Corners: top left, top right, bottom left, bottom right
	var u, v;
	if (turn = 90)
	{
		u = [ u1, u1, u2, u2 ]
		v = [ v2, v1, v2, v1 ]
	}
	else if (turn = 180)
	{
		u = [ u2, u1, u2, u1 ]
		v = [ v2, v2, v1, v1 ]
	}
	else if (turn = 270)
	{
		u = [ u2, u2, u1, u1 ]
		v = [ v1, v2, v1, v2 ]
	}
	else
	{
		u = [ u1, u2, u1, u2 ]
		v = [ v1, v1, v2, v2 ]
	}

	render_set_texture(null, tex)
	draw_primitive_begin(pr_trianglestrip)
	draw_vertex_texture_color(x1, y1, u[0], v[0], c_white, 1)
	draw_vertex_texture_color(x2, y1, u[1], v[1], c_white, 1)
	draw_vertex_texture_color(x1, y2, u[2], v[2], c_white, 1)
	draw_vertex_texture_color(x2, y2, u[3], v[3], c_white, 1)
	draw_primitive_end()
	render_set_texture(null, 0)
}
