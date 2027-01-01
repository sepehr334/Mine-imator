/// @desc Changes a Blockbench rotation to the rotation order of the app, in the order of the file.
/// @arg rotation

function bbmodel_get_rotation(rot)
{
	var sx, cx, sy, cy, sz, cz;
	sx = dsin(rot[X])
	cx = dcos(rot[X])
	sy = dsin(rot[Y])
	cy = dcos(rot[Y])
	sz = dsin(rot[Z])
	cz = dcos(rot[Z])

	return vec3(
		radtodeg(arcsin(clamp(sz * sy * cx - cz * sx, -1, 1))),
		radtodeg(arctan2(cz * sy * cx + sz * sx, cy * cx)),
		radtodeg(arctan2(-sz * cy, sz * sy * sx + cz * cx))
	)
}
