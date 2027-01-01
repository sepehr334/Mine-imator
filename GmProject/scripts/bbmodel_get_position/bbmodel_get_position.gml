/// @desc Turns a Blockbench position half around, in the order of the file.
/// @arg vector

function bbmodel_get_position(v)
{
	return vec3(-v[X], v[Y], -v[Z])
}
