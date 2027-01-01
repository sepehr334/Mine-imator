function action_env_volume_ambient(value, add)
{
	if (!history_undo && !history_redo)
	{
		if (action_tl_select_single_type(e_tl_type.ENVIRONMENT))
		{
			tl_value_set_start(action_env_volume_ambient, true)
			tl_value_set(e_value.ENV_VOLUME_AMBIENT, value / 100, add)
			tl_value_set_done()
			return 0
		}

		history_set_var(action_env_volume_ambient, env_volume_ambient, env_volume_ambient * add + value / 100, true)
	}
	else
		value *= 100

	env_volume_ambient = env_volume_ambient * add + value / 100
}
